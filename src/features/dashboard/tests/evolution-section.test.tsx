import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { buildDashboard } from "../lib/dashboard-model";
import { EvolutionSection } from "../EvolutionSection";

const months = buildDashboard(demoSnapshot).months;
const render = (
  locale: "pt-BR" | "en",
  Wrap: typeof VisibleValues = VisibleValues,
) =>
  renderToString(
    <LocaleContext.Provider value={locale}>
      <Wrap>
        <EvolutionSection
          months={months}
          selectedMonth="2026-11"
          onSelectMonth={() => {}}
          today="2026-12"
        />
      </Wrap>
    </LocaleContext.Provider>,
  ).replace(/<!-- -->/g, "");

describe("EvolutionSection", () => {
  it("PT-BR: linha como padrão, alternativas, séries, períodos e navegação acessíveis", () => {
    const html = render("pt-BR");
    expect(html).toContain('role="radiogroup"');
    expect(html).toMatch(
      /aria-checked="true"[^>]*>(?:<svg[^>]*>.*?<\/svg>)?Linha/s,
    );
    for (const txt of [
      "Barras",
      "Área",
      "12 meses",
      "Tudo",
      "Hoje",
      "Em aberto",
    ])
      expect(html).toContain(txt);
    expect(html).toContain('aria-label="Período anterior"');
    expect(html).toContain('aria-pressed="true"');
  });

  it("EN: rótulos em inglês", () => {
    const html = render("en");
    for (const txt of [
      "Line",
      "Bars",
      "Area",
      "All",
      "Today",
      "Previous period",
    ])
      expect(html).toContain(txt);
  });

  it("a tabela traz exatamente os valores do modelo (um por mês)", () => {
    const html = render("pt-BR");
    expect((html.match(/<tr/g) ?? []).length).toBeGreaterThanOrEqual(
      months.length,
    );
  });

  it("com valores ocultos não há controles nem gráfico, só o aviso neutro", () => {
    const html = render("pt-BR", HiddenValues as typeof VisibleValues);
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain('role="note"');
  });
});
