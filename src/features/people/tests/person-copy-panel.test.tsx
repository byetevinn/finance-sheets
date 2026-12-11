import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { Privacy } from "../../../../tests/helpers/privacy";
import { BilateralPanel } from "../copy/BilateralPanel";
import { HistoryPanel } from "../copy/HistoryPanel";
import { PersonCopyBody } from "../copy/PersonCopyAction";
import { shareSnapshot, TODAY } from "./share-fixture";

const html = (node: React.ReactNode, values = false, personal = false) =>
  renderToString(
    <LocaleContext.Provider value="pt-BR">
      <Privacy values={values} personal={personal}>
        {node}
      </Privacy>
    </LocaleContext.Provider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/&nbsp;|&#x27;|\u00a0/g, " ");

const body = (snapshot = shareSnapshot(), stale = false) => (
  <PersonCopyBody
    snapshot={snapshot}
    personId="pa"
    today={TODAY}
    stale={stale}
    onClose={() => {}}
  />
);

describe("cópia da pessoa (SSR; interação no E2E)", () => {
  it("visível: duas direções, líquido em centavos, prévia e botão explícito", () => {
    const h = html(body());
    expect(h).toContain("Posição em aberto (dois sentidos)");
    expect(h).toContain("Total a receber");
    expect(h).toContain("Total a pagar");
    expect(h).toContain("R$ 100,00");
    expect(h).toContain("R$ 250,00");
    expect(h).toContain("-R$ 150,00");
    expect(h).toContain("Prévia (como no WhatsApp)");
    expect(h).toContain("Copiar texto");
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])(
    "valores=%s identificação=%s ocultos: nada é gerado nem vazado",
    (v, p) => {
      const h = html(body(), v, p);
      expect(h).toContain("Cópia indisponível");
      for (const secret of [
        "Ana Exemplo",
        "Empréstimo A",
        "Conta com Ana",
        "100,00",
        "250,00",
      ])
        expect(h).not.toContain(secret);
      expect(h).not.toContain("copy-preview");
      expect(h).not.toContain("Copiar texto");
    },
  );

  it("dados desatualizados: nenhum texto de cobrança", () => {
    const h = html(body(shareSnapshot(), true));
    expect(h).not.toContain("copy-preview");
    expect(h).not.toContain("Copiar texto");
  });

  it("lado a pagar incompleto: mostra o limite, preserva receber, sem prévia nem cópia", () => {
    const s = shareSnapshot({
      availability: {
        unavailable: [],
        incomplete: ["payments"],
        diagnostics: [],
      },
    });
    const h = html(<BilateralPanel snapshot={s} personId="pa" today={TODAY} />);
    expect(h).toContain("R$ 100,00");
    expect(h).toContain("dados incompletos ou obrigações não comprovadas");
    expect(h).toContain("Saldo líquido indeterminado");
    expect(h).not.toContain("copy-preview");
    expect(h).not.toContain("Copiar texto");
  });

  it("histórico: prévia com competência e botão; fonte incompleta bloqueia com motivo", () => {
    const ok = html(
      <HistoryPanel snapshot={shareSnapshot()} personId="pa" today={TODAY} />,
    );
    expect(ok).toContain("competência Junho de 2026");
    expect(ok).toContain("Copiar texto");
    const bad = html(
      <HistoryPanel
        snapshot={shareSnapshot({
          availability: {
            unavailable: [],
            incomplete: ["receipts"],
            diagnostics: [],
          },
        })}
        personId="pa"
        today={TODAY}
      />,
    );
    expect(bad).toContain("Cópia bloqueada: histórico não comprovado");
    expect(bad).not.toContain("copy-preview");
    expect(bad).not.toContain("Copiar texto");
  });

  it("inglês: rótulos e datas ISO", () => {
    const h = renderToString(
      <LocaleContext.Provider value="en">
        <Privacy values={false} personal={false}>
          <BilateralPanel
            snapshot={shareSnapshot()}
            personId="pa"
            today={TODAY}
          />
        </Privacy>
      </LocaleContext.Provider>,
    );
    expect(h).toContain("Net balance (informational)");
    expect(h).toContain("2026-12-15");
  });

  it.each([["debts"], ["installments"], ["payments"]] as const)(
    "fonte %s indisponível: diálogo renderiza degradado, sem cópia definitiva",
    (key) => {
      const snap = shareSnapshot({
        availability: { unavailable: [key], diagnostics: [] },
      });
      const h = html(body(snap));
      expect(h).toContain("Total a receber");
      expect(h).not.toContain("Copiar texto");
    },
  );

  it("history indisponível: o resumo bilateral independe do histórico e o diálogo não quebra", () => {
    const snap = shareSnapshot({
      availability: { unavailable: ["history"], diagnostics: [] },
    });
    expect(html(body(snap))).toContain("Total a receber");
  });
});
