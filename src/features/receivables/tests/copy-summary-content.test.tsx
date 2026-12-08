import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { Privacy } from "../../../../tests/helpers/privacy";
import { CopySummaryContent } from "../copy/CopySummaryContent";
import { CopySummaryAction, localToday } from "../copy/CopySummaryDialog";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const s = snap(
  [
    d("d1", "Parcela de equipamento", 35_000),
    d("d2", "Despesa compartilhada", 8_550),
  ],
  [
    p("i1", "d1", 1, "2026-12-10", 35_000),
    p("i2", "d2", 1, "2026-12-20", 8_550),
  ],
);
const render = (
  values: boolean,
  personal: boolean,
  locale: "pt-BR" | "en" = "pt-BR",
  who = "pa",
  snapshot = s,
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
  it("visível: mostra prévia, botão de cópia, aviso de clipboard e período padrão", () => {
    const h = render(false, false);
    expect(h).toContain("Pessoa Exemplo");
    expect(h).toContain("Total em aberto no período R$ 435,50");
    expect(h).toContain("Copiar texto");
    expect(h).toContain("área de transferência deste dispositivo");
    expect(h).toContain('type="radio"');
    expect(h).toContain("Este mês");
    expect(h).not.toContain("Cópia copiada");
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
      expect(h).not.toContain("Pessoa Exemplo");
      expect(h).not.toContain("Parcela de equipamento");
      expect(h).not.toMatch(/435|350,00|85,50/);
      expect(h).not.toContain("<textarea");
      expect(h).not.toContain("Copiar texto");
    },
  );

  it("inglês e isolamento de pessoa: outra pessoa não vê dados da primeira", () => {
    const en = render(false, false, "en");
    expect(en).toContain("Copy text");
    expect(en).toContain("Total outstanding in the period");
    const other = render(false, false, "pt-BR", "pb");
    expect(other).toContain("Nenhum saldo em aberto neste recorte.");
    expect(other).not.toContain("Parcela de equipamento");
    expect(other).not.toContain("<textarea");
  });

  it("saldo vazio não oferece cópia", () => {
    expect(render(false, false, "pt-BR", "pa", snap([], []))).not.toContain(
      "Copiar texto",
    );
  });

  it("ação fecha por padrão e não renderiza conteúdo até abrir", () => {
    const h = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <Privacy values={false} personal={false}>
          <CopySummaryAction snapshot={s} personId="pa" today={TODAY} />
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
});
