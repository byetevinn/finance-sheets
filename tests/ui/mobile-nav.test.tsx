import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell } from "../../src/shared/ui/AppShell";
import { VisibleValues } from "../helpers/privacy";

const shell = (locale: "pt-BR" | "en") =>
  renderToString(
    <VisibleValues>
      <AppShell
        activeSection="dashboard"
        onNavigate={() => {}}
        theme="system"
        onThemeChange={() => {}}
        locale={locale}
        onLocaleChange={() => {}}
        searchSlot={<button type="button">buscar-slot</button>}
        syncSlot={<button type="button">sync-slot</button>}
        accountSlot={<button type="button">conta-slot</button>}
      >
        <p>conteúdo</p>
      </AppShell>
    </VisibleValues>,
  );

describe("navegação e header enxuto (#88)", () => {
  it("barra inferior fixa só com os 4 módulos financeiros, respeitando safe-area", () => {
    const html = shell("pt-BR");
    const nav = html.slice(html.lastIndexOf("<nav aria-label"));
    for (const label of ["Início", "Receber", "Pagar", "Pessoas", "Eventos"])
      expect(nav).toContain(label);
    expect(nav).not.toContain("Configurações");
    expect(nav).not.toContain("Mais");
    expect(nav).toContain("env(safe-area-inset-bottom)");
    expect(html).toContain("env(safe-area-inset-bottom)");
  });

  it("sidebar não repete Configurações; EN usa Receive/Pay", () => {
    const html = shell("en");
    expect(html).not.toContain("Settings");
    expect(html).toContain("Receive");
    expect(html).toContain("Pay<");
  });

  it("header traz apenas buscar, sincronizar e menu da conta, sem grupos de tema/idioma/privacidade", () => {
    const html = shell("pt-BR");
    const header = html.slice(
      html.indexOf("<header"),
      html.indexOf("</header>"),
    );
    expect(header).toMatch(/buscar-slot[^]*sync-slot[^]*conta-slot/);
    expect(header).not.toContain("PT-BR");
    expect(header).not.toContain("Valores");
    expect(header).not.toContain("aria-pressed");
    expect(header).not.toContain("Última atualização");
  });
});
