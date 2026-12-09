import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { VisibleValues } from "../../../../tests/helpers/privacy";
import { buildDashboard } from "../lib/dashboard-model";
import { DashboardView } from "../DashboardView";

const render = (locale: "pt-BR" | "en") =>
  renderToString(
    <LocaleContext.Provider value={locale}>
      <VisibleValues>
        <DashboardView snapshot={demoSnapshot} today="2026-12" />
      </VisibleValues>
    </LocaleContext.Provider>,
  );

const plain = (html: string) =>
  html.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");

describe("DashboardView", () => {
  const html = plain(render("pt-BR"));

  it("mostra cards de saldo e situação", () => {
    for (const text of [
      "R$ 4.100,00",
      "R$ 850,00",
      "R$ 3.250,00",
      "R$ 500,00",
      "R$ 1.400,00",
      "R$ 2.200,00",
    ])
      expect(html).toContain(text);
  });

  it("seletor de mês traz só meses com registros", () => {
    expect(buildDashboard(demoSnapshot).months).toHaveLength(5);
    // Select de mês fechado (componente compartilhado): mostra o mês padrão e é um combobox.
    expect(html).toContain('role="combobox"');
    expect(html).not.toContain("<select");
  });

  it("tabela mensal concilia com os cards do mês (último mês)", () => {
    expect(html).toContain("Resultado do mês · dezembro de 2026");
    expect(html).toContain("R$ 1.700,00"); // previsto e em aberto de dez/2026 também na tabela
  });

  it("separa eventos provisórios e explica a competência", () => {
    expect(html).toContain("Eventos provisórios (1)");
    expect(html).toContain("Não entram nos totais");
    expect(html).toContain("data efetiva");
  });

  it("informa recebimento sem mês fora dos meses", () => {
    expect(html).toContain("Recebido sem mês (só histórico)");
    expect(html).toContain("R$ 100,00");
  });

  it("renderiza em inglês", () => {
    const en = plain(render("en"));
    expect(en).toContain("Provisional events (1)");
    expect(en).toContain("All people");
  });
});
