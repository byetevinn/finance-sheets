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
  extra: { today?: string; initialView?: "chart" | "table" } = {},
) =>
  renderToString(
    <LocaleContext.Provider value={locale}>
      <Wrap>
        <EvolutionSection
          months={months}
          selectedMonth="2026-11"
          onSelectMonth={() => {}}
          today={extra.today ?? "2026-12"}
          initialView={extra.initialView}
        />
      </Wrap>
    </LocaleContext.Provider>,
  ).replace(/<!-- -->/g, "");

describe("EvolutionSection", () => {
  it("PT-BR: controles compactos, linha/6 meses/previsto+recebido como padrão", () => {
    const html = render("pt-BR");
    expect(html).toContain('role="radiogroup"');
    // tipo por ícone com nome acessível; linha selecionada
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Linha"/);
    for (const txt of [
      "Barras",
      "Área",
      "6 meses",
      "Em aberto",
      "Gráfico",
      "Tabela",
    ])
      expect(html).toContain(txt);
    // período único: presets só dentro do popover (fechado)
    expect(html).not.toContain("Personalizado");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-label="Período anterior"');
    expect(html).toContain('aria-pressed="true"');
    // Hoje é contextual: mês atual dentro da janela → ausente
    expect(html).not.toContain(">Hoje<");
    // intervalo sem ano repetido
    expect(html).toMatch(/Exibindo: <\/span>[^<\d]+ 20\d\d – [^<\d]+ 20\d\d</);
    expect(html).not.toMatch(/20\d\d 20\d\d/);
    expect(html).not.toMatch(/2026 – [^<]*2026</);
  });

  it("Hoje aparece só quando o mês atual está fora da janela", () => {
    expect(render("pt-BR", VisibleValues, { today: "2027-06" })).toContain(
      "Hoje",
    );
  });

  it("EN: rótulos em inglês", () => {
    const html = render("en");
    for (const txt of [
      "Line",
      "Bars",
      "Area",
      "6 months",
      "Previous period",
      "Table",
    ])
      expect(html).toContain(txt);
  });

  it("gráfico e tabela são modos do mesmo card; a tabela traz as quatro séries do recorte", () => {
    const chart = render("pt-BR");
    expect(chart).not.toContain("<table");
    const table = render("pt-BR", VisibleValues, { initialView: "table" });
    expect(table).toContain("<table");
    for (const h of ["Previsto", "Recebido", "Em aberto", "Pago"])
      expect(table).toContain(h);
    const rows = (table.match(/<tr/g) ?? []).length - 1;
    expect(rows).toBeLessThanOrEqual(6);
    expect(rows).toBeGreaterThan(0);
  });

  it("com valores ocultos não há controles nem gráfico, só o aviso neutro", () => {
    const html = render("pt-BR", HiddenValues as typeof VisibleValues);
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain('role="note"');
  });
});
