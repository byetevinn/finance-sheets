import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { sectionFromPath } from "../../src/app/sections";

function render(path: string): string {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <AppLayout />
    </MemoryRouter>,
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
    expect(html).toContain('aria-current="page"');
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

  it("mostra a prévia fictícia no início", () => {
    expect(render("/")).toContain("5.200,00");
  });
});
