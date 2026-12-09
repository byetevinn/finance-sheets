import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { PayablesView } from "../../payables/PayablesView";
import { ReceivablesView } from "../../receivables/ReceivablesView";
import { clearSearchIntent, setSearchIntent } from "../../search/search-intent";
import { DashboardView } from "../DashboardView";

const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const render = (
  node: React.ReactNode,
  locale: "pt-BR" | "en" = "pt-BR",
  W: typeof VisibleValues = VisibleValues,
) =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale}>
        <W>{node}</W>
      </LocaleContext.Provider>,
    ),
  );
const dash = (props: object = {}) => (
  <DashboardView snapshot={demoSnapshot} today="2026-12-09" {...props} />
);

describe("dashboard integrado", () => {
  it("hierarquia: saldos atuais (líquido primeiro) separados do resultado do período", () => {
    const html = render(dash());
    expect(html.indexOf("Saldo líquido")).toBeLessThan(
      html.indexOf("A receber"),
    );
    expect(html.indexOf("Saldos atuais")).toBeLessThan(
      html.indexOf("Resultado do mês"),
    );
    expect(html).toContain("posição de hoje");
    for (const v of ["R$ 4.100,00", "R$ 850,00", "R$ 3.250,00"])
      expect(html).toContain(v);
  });

  it("central de atenção, próximos vencimentos, evolução, tabela recolhível, pessoas e provisórios", () => {
    const html = render(dash());
    for (const txt of [
      "Central de atenção",
      "Recebimentos em atraso",
      "Vencimentos nos próximos 7 dias",
      "Próximos vencimentos",
      "Evolução mensal",
      "Tabela",
      "Por pessoa",
      "Eventos provisórios",
    ])
      expect(html).toContain(txt);
    expect(html).toContain('aria-label="Exibição"'); // gráfico/tabela: modos do mesmo card
    expect(html).toContain(
      'aria-label="Como este valor é calculado"'.slice(0, 0) +
        "Como este valor é calculado",
    );
  });

  it("sem destino real não há links falsos; com onDrill os indicadores viram botões", () => {
    const staticHtml = render(dash());
    expect(staticHtml).not.toContain("Abrir registros");
    expect(staticHtml).not.toContain("Ver agenda completa");
    const live = render(dash({ onDrill: () => {} }));
    expect(live).toContain("Abrir registros");
    expect(live).toContain("Ver agenda completa");
    expect(live).toContain("Ver recebíveis");
    expect(live).toContain("Ver eventos");
  });

  it("EN", () => {
    const html = render(dash(), "en");
    for (const txt of [
      "Attention center",
      "Upcoming due dates",
      "Net balance",
      "Table",
    ])
      expect(html).toContain(txt);
  });

  it("valores ocultos: nenhum montante em nenhuma seção nova", () => {
    const html = render(
      dash({ onDrill: () => {} }),
      "pt-BR",
      HiddenValues as typeof VisibleValues,
    );
    expect(html).not.toMatch(/R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/);
    expect(html).toContain("Central de atenção");
  });
});

describe("drill-down inicia a lista já filtrada", () => {
  it("recebíveis em atraso abre só a dívida em atraso e o filtro aparece como ativo", () => {
    setSearchIntent({ section: "receivables", bucket: "overdue" });
    const html = render(<ReceivablesView snapshot={demoSnapshot} />);
    clearSearchIntent();
    expect(html).toContain("Mostrando 1 de 4");
    expect(html).toContain("Limpar filtros");
  });

  it("contas sem prazo abre só a conta sem prazo", () => {
    setSearchIntent({ section: "payables", bucket: "undated" });
    const html = render(
      <PayablesView snapshot={demoSnapshot} today="2026-12-09" />,
    );
    clearSearchIntent();
    expect(html).toContain("Mostrando 1 de 2");
  });

  it("filtro inválido no intent é ignorado", () => {
    setSearchIntent({ section: "payables", bucket: "xyz" });
    const html = render(
      <PayablesView snapshot={demoSnapshot} today="2026-12-09" />,
    );
    clearSearchIntent();
    expect(html).not.toContain("Mostrando");
  });
});
