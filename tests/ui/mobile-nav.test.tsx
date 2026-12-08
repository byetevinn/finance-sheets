import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell } from "../../src/shared/ui/AppShell";
import { VisibleValues } from "../helpers/privacy";

const shell = (locale: "pt-BR" | "en", signOut = true) =>
  renderToString(
    <VisibleValues>
      <AppShell
        activeSection="settings"
        onNavigate={() => {}}
        theme="system"
        onThemeChange={() => {}}
        locale={locale}
        onLocaleChange={() => {}}
        onSignOut={signOut ? () => {} : undefined}
      >
        <p>conteúdo</p>
      </AppShell>
    </VisibleValues>,
  );

describe("navegação mobile", () => {
  it("barra inferior fixa com 4 áreas + Mais, respeitando safe-area", () => {
    const html = shell("pt-BR");
    const nav = html.slice(html.lastIndexOf("<nav aria-label"));
    for (const label of ["Início", "Receber", "Pagar", "Eventos", "Mais"])
      expect(nav).toContain(label);
    expect(nav).not.toContain("Configurações"); // fica dentro de Mais
    expect(nav).toContain("env(safe-area-inset-bottom)");
    expect(nav).toContain('aria-expanded="false"');
    expect(html).toContain("env(safe-area-inset-bottom)"); // main compensa a altura da barra
  });

  it("Mais indica a rota ativa de Configurações; EN usa Receive/Pay/More", () => {
    const html = shell("en");
    expect(html).toContain("Receive");
    expect(html).toContain("Pay<");
    expect(html).toContain("More");
    expect(html).toMatch(/aria-current="page"[^>]*>[^]*?More/);
  });

  it("privacidade fica no header (2 botões) em qualquer largura; tema/idioma saem do header mobile", () => {
    const html = shell("pt-BR");
    const header = html.slice(
      html.indexOf("<header"),
      html.indexOf("</header>"),
    );
    expect(
      (header.match(/Valores (ocultos|visíveis)/g) ?? []).length,
    ).toBeGreaterThanOrEqual(2); // mobile + desktop não duplicam rótulo no mesmo grupo
    expect(header).toContain("md:hidden");
    expect(header).toContain("hidden flex-wrap");
  });
});
