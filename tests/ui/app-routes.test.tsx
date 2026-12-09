import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/AppLayout";
import { sectionFromPath } from "../../src/shared/lib/sections";
import { VisibleValues } from "../helpers/privacy";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";

function render(path: string, demo = false): string {
  const controller = new SessionController(null);
  if (demo) controller.startDemo();
  return renderToString(
    <VisibleValues>
      <SessionProvider controller={controller}>
        <MemoryRouter initialEntries={[path]}>
          <AppLayout />
        </MemoryRouter>
      </SessionProvider>
    </VisibleValues>,
  );
}

describe("rotas e shell", () => {
  it.each([
    ["/", "Início"],
    ["/receivables", "Recebíveis"],
    ["/payables", "A pagar"],
    ["/events", "Eventos"],
    ["/settings", "Configurações"],
  ])("renderiza %s com shell e navegação", (path, label) => {
    const html = render(path);
    expect(html).toContain("Finance Sheets");
    expect(html).toContain(label);
    // Configurações não tem item de navegação: abre pelo menu da conta (fechado no SSR).
    if (path !== "/settings") expect(html).toContain('aria-current="page"');
  });

  it("marca a seção ativa e oferece pular para o conteúdo", () => {
    const html = render("/events");
    expect(html.match(/aria-current="page"/g)).toHaveLength(2); // sidebar + bottom nav
    expect(html).toContain('href="#main"');
  });

  it("mapeia caminhos para seções, com fallback para o início", () => {
    expect(sectionFromPath("/receivables")).toBe("receivables");
    expect(sectionFromPath("/events/x")).toBe("events");
    expect(sectionFromPath("/inexistente")).toBe("dashboard");
  });

  it("sem fonte escolhida, o início não mostra dados e oferece a demonstração", () => {
    const html = render("/");
    expect(html).toContain("Escolha uma fonte de dados");
    expect(html).not.toContain("R$");
  });

  it("com a demonstração ativa, o início mostra o dashboard fictício", () => {
    const html = render("/", true).replace(/&nbsp;|\u00a0/g, " ");
    expect(html).toContain("R$ 4.100,00");
    expect(html).toContain("Demonstração com dados fictícios");
  });

  it("sem serviços privados, configurações não expõe login nem campos de ID", () => {
    const html = render("/settings");
    expect(html).toContain("ainda não disponível");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Entrar com Google");
  });
});
