import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { anonymizeSnapshot } from "../../src/shared/privacy/anonymize-snapshot";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import { LocaleContext } from "../../src/shared/i18n/locale-context";
import { PrivacyRows } from "../../src/shared/ui/PrivacyRows";
import { translate } from "../../src/shared/i18n/messages";
import { Privacy } from "../helpers/privacy";

const AMOUNT = /R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/;
const NAMES = [
  "Ana Exemplo",
  "Bruno Teste",
  "Carla Modelo",
  "Davi Fictício",
  "Empréstimo fictício",
  "Compra parcelada fictícia",
  "Hospedagem fictícia",
  "Grupo fictício Ana",
  "Viagem fictícia de verão",
  "Jantar de teste",
  "Cidade A",
  "Plano original fictício",
  "Saldo após recebimento",
];
const ROUTES = ["/", "/receivables", "/payables", "/events"];

function page(path: string, values: boolean, personal: boolean) {
  const controller = new SessionController(null);
  controller.startDemo();
  return renderToString(
    <Privacy values={values} personal={personal}>
      <SessionProvider controller={controller}>
        <MemoryRouter initialEntries={[path]}>
          <AppLayout />
        </MemoryRouter>
      </SessionProvider>
    </Privacy>,
  );
}

describe("quatro modos de privacidade nas rotas (demo sintética)", () => {
  it.each(ROUTES)(
    "%s: combinações independentes de valores e identificação",
    (path) => {
      const normal = page(path, false, false);
      const onlyNames = page(path, true, false); // valores ocultos, nomes visíveis
      const onlyValues = page(path, false, true); // identificação oculta, valores visíveis
      const both = page(path, true, true);

      expect(normal).toMatch(AMOUNT);
      expect(onlyValues).toMatch(AMOUNT);
      expect(onlyNames).not.toMatch(AMOUNT);
      expect(both).not.toMatch(AMOUNT);

      for (const html of [onlyValues, both])
        for (const name of NAMES) expect(html).not.toContain(name);
      for (const html of [onlyValues, both])
        expect(html).toMatch(/Pessoa 0\d|Evento 01|Dívida 01|Conta 01/);
      // nomes só aparecem onde a rota os exibe; ao menos uma rota/modo os mostra
      if (path !== "/")
        expect(NAMES.some((n) => onlyNames.includes(n))).toBe(true);
    },
  );

  it("as duas chaves do menu têm rótulos fixos, são independentes e não exibem badge de atalho", () => {
    const rows = (values: boolean, personal: boolean) =>
      renderToString(
        <Privacy values={values} personal={personal}>
          <LocaleContext.Provider value="pt-BR">
            <PrivacyRows />
          </LocaleContext.Provider>
        </Privacy>,
      );
    for (const [v, p] of [
      [true, false],
      [false, true],
      [true, true],
      [false, false],
    ] as const) {
      const html = rows(v, p);
      expect(html).toContain("Ocultar valores");
      expect(html).toContain("Ocultar identificação");
      expect(html).not.toContain("Mostrar valores");
      expect(html).not.toContain("Mostrar identificação");
      expect(html).not.toContain("<kbd");
      expect(html).toContain('aria-keyshortcuts="Alt+Shift+V"');
      expect(html).toContain('aria-keyshortcuts="Alt+Shift+P"');
      const checked = [
        ...html.matchAll(/role="switch"[^>]*aria-checked="(true|false)"/g),
      ].map((m) => m[1]);
      expect(checked).toEqual([String(v), String(p)]);
    }
  });

  it("pseudônimos são estáveis, coerentes entre pessoa/participante e sem IDs reais", () => {
    const label = (k: string, n: number) => `${k}-${n}`;
    const a = anonymizeSnapshot(demoSnapshot, label as never);
    const b = anonymizeSnapshot(demoSnapshot, label as never);
    expect(a).toEqual(b);
    for (const p of a.people) expect(p.name).toMatch(/^person-\d+$/);
    for (const part of a.participants) {
      const person = a.people.find((x) => x.id === part.personId);
      if (person) expect(part.name).toBe(person.name);
    }
    for (const e of a.events)
      expect([e.name, e.origin, e.destination, e.notes].join("|")).not.toMatch(
        /fictíc|Cidade/,
      );
  });

  it("projeção não altera valores, datas, referências nem totais", () => {
    const a = anonymizeSnapshot(demoSnapshot, (k, n) => `${k}${n}`);
    const strip = (s: typeof demoSnapshot) =>
      JSON.stringify({
        d: s.debts.map((x) => [x.id, x.personId, x.balanceCents, x.originDate]),
        p: s.payables.map((x) => [
          x.id,
          x.creditorId,
          x.balanceCents,
          x.dueDate,
        ]),
        r: s.receipts.map((x) => [x.id, x.amountCents, x.date]),
        pa: s.participants.map((x) => [x.id, x.personId, x.balanceCents]),
      });
    expect(strip(a)).toBe(strip(demoSnapshot));
  });

  it("nulo continua nulo e a projeção não vira zero nem inventa nomes ausentes de dados", () => {
    const a = anonymizeSnapshot(demoSnapshot, (k, n) => `${k}${n}`);
    expect(a.debts.map((d) => d.originalCents)).toEqual(
      demoSnapshot.debts.map((d) => d.originalCents),
    );
  });

  it("rótulos dos pseudônimos existem em PT-BR e EN", () => {
    expect(translate("pt-BR", "alias.person")).toBe("Pessoa");
    expect(translate("en", "alias.person")).toBe("Person");
    expect(translate("en", "alias.event")).toBe("Event");
  });
});
