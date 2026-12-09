import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { Privacy } from "../../../../tests/helpers/privacy";
import { CopySummaryContent } from "../copy/CopySummaryContent";
import {
  CopyDialogBody,
  CopySummaryAction,
  localToday,
} from "../copy/CopySummaryDialog";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const ok = snap(
  [d("d1", "Parcela de equipamento", 35_000), d("d2", "Atraso antigo", 20_000)],
  [
    p("i1", "d1", 1, "2026-12-20", 35_000),
    p("i2", "d2", 1, "2026-10-10", 20_000),
  ],
);
const render = (
  values: boolean,
  personal: boolean,
  locale: "pt-BR" | "en" = "pt-BR",
  who = "pa",
  snapshot = ok,
) =>
  renderToString(
    <LocaleContext.Provider value={locale}>
      <Privacy values={values} personal={personal}>
        <CopySummaryContent snapshot={snapshot} personId={who} today={TODAY} />
      </Privacy>
    </LocaleContext.Provider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/&nbsp;|&#x27;/g, " ");

describe("painel de cópia do resumo", () => {
  it("padrão: período estrito, outras pendências desmarcadas, prévia e botão", () => {
    const h = render(false, false);
    expect(h).toContain("Total confirmado do período R$ 350,00");
    expect(h).not.toContain("Atraso antigo");
    expect(h).not.toContain("Total combinado");
    expect(h).toContain("Pendências deste mês");
    expect(h).toMatch(/<input[^>]*type="radio"[^>]*checked[^>]*>/);
    expect(h).toContain("Há outras pendências fora deste período");
    expect(h).toContain("Copiar texto");
    expect(h).toContain("caracteres");
    expect(h).toContain("Ver texto original");
    expect(h).not.toContain("Incluir outras pendências"); // só no preset Personalizado
    expect(h).toContain("área de transferência deste dispositivo");
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])(
    "valores=%s identificação=%s oculta: bloqueia prévia e botão, sem vazar dados",
    (v, pe) => {
      const h = render(v, pe);
      expect(h).toContain("Cópia indisponível");
      for (const secret of [
        "Pessoa Exemplo",
        "Parcela de equipamento",
        "Atraso antigo",
        "350,00",
        "200,00",
      ])
        expect(h).not.toContain(secret);
      expect(h).not.toContain("<textarea");
      expect(h).not.toContain("Copiar texto");
    },
  );

  it("inglês e isolamento de pessoa", () => {
    const en = render(false, false, "en");
    expect(en).toContain("Copy text");
    expect(en).toContain("pending items");
    expect(en).toContain("characters");
    const other = render(false, false, "pt-BR", "pb");
    expect(other).toContain("Nenhum saldo em aberto para esta pessoa.");
    expect(other).not.toContain("Parcela de equipamento");
    expect(other).not.toContain("<textarea");
  });

  it("recorte vazio com saldo existente não afirma ausência de saldo da pessoa", () => {
    const s = snap(
      [d("d1", "Futura", 1_000)],
      [p("i1", "d1", 1, "2027-05-10", 1_000)],
    );
    const h = render(false, false, "pt-BR", "pa", s);
    expect(h).toContain("Nenhum saldo atribuível a este período.");
    expect(h).not.toContain("Nenhum saldo em aberto para esta pessoa");
    expect(h).not.toContain("Copiar texto");
  });

  it("saldo nulo sem itens: indeterminado, nunca 'nenhum saldo', sem cópia", () => {
    const h = render(
      false,
      false,
      "pt-BR",
      "pa",
      snap([d("d1", "Nulo", null)], []),
    );
    expect(h).toContain("Saldo indeterminado");
    expect(h).toContain("valor desconhecido");
    expect(h).not.toContain("Nenhum saldo");
    expect(h).not.toContain("<textarea");
    expect(h).not.toContain("Copiar texto");
  });

  it.each([
    [
      "parcela nula",
      snap([d("d1", "X", 1_000)], [p("i1", "d1", 1, "2026-12-10", null)]),
    ],
    [
      "saldo sem detalhe",
      snap([d("d1", "X", 1_000, { scheduledCents: 1_000 })], []),
    ],
    [
      "quitada com parcela positiva",
      snap([d("d1", "X", 0)], [p("i1", "d1", 1, "2026-12-10", 500)]),
    ],
    [
      "soma divergente",
      snap([d("d1", "X", 9_000)], [p("i1", "d1", 1, "2026-12-10", 100)]),
    ],
    [
      "estado desconhecido",
      snap(
        [d("d1", "X", 1_000)],
        [p("i1", "d1", 1, "2026-12-10", 1_000, { planState: "Novo" })],
      ),
    ],
  ])("%s: indeterminado e cópia bloqueada", (_n, s) => {
    const h = render(false, false, "pt-BR", "pa", s);
    expect(h).toContain("Saldo indeterminado");
    expect(h).not.toContain("Nenhum saldo");
    expect(h).not.toContain("Copiar texto");
  });

  it("aviso de data aponta o tipo correto (campos P/N), não 'valor desconhecido'", () => {
    const h = render(
      false,
      false,
      "pt-BR",
      "pa",
      snap(
        [d("d1", "X", 1_000)],
        [p("i1", "d1", 1, "2026-12-10", 1_000, { datePrecision: "Exato" })],
      ),
    );
    expect(h).toContain(
      "precisão da data ou natureza da previsão desconhecida ou contraditória",
    );
    expect(h).not.toContain("valor desconhecido");
  });

  it("parcial: mostra só o comprovado com aviso, sem botão de cópia", () => {
    const s = snap(
      [d("d1", "Nulo", null), d("d2", "Comprovada", 1_000)],
      [p("i2", "d2", 1, "2026-12-10", 1_000)],
    );
    const h = render(false, false, "pt-BR", "pa", s);
    expect(h).not.toContain("<textarea");
    expect(h).toContain("select-none");
    expect(h).toContain("ATENÇÃO: subtotal parcial comprovado");
    expect(h).toContain("Cópia bloqueada");
    expect(h).toContain("valor desconhecido");
    expect(h).not.toContain("Copiar texto");
    expect(h).not.toContain("Total confirmado");
  });

  it("ação fecha por padrão e não renderiza conteúdo até abrir", () => {
    const h = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <Privacy values={false} personal={false}>
          <CopySummaryAction snapshot={ok} personId="pa" today={TODAY} />
        </Privacy>
      </LocaleContext.Provider>,
    );
    expect(h).toContain("Copiar resumo");
    expect(h).not.toContain("Pessoa Exemplo");
    expect(h).not.toContain("<textarea");
  });

  it("data local usa o calendário local", () => {
    expect(localToday(new Date(2026, 11, 8, 23, 59))).toBe("2026-12-08");
  });

  it("bloqueia a cópia quando a última atualização falhou (dados antigos)", () => {
    const body = (stale: boolean, locale: "pt-BR" | "en") =>
      renderToString(
        <LocaleContext.Provider value={locale}>
          <Privacy values={false} personal={false}>
            <CopyDialogBody
              snapshot={ok}
              personId="pa"
              today={TODAY}
              stale={stale}
            />
          </Privacy>
        </LocaleContext.Provider>,
      );
    const pt = body(true, "pt-BR");
    expect(pt).toContain("podem estar desatualizados");
    expect(pt).not.toContain("Parcela de equipamento");
    expect(pt).not.toContain("Copiar");
    expect(body(true, "en")).toContain("may be out of date");
    expect(body(false, "pt-BR")).toContain("Parcela de equipamento");
  });
});
