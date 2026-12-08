import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { parsePublicConfig } from "../../src/shared/session/public-config";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";

const CLIENT =
  "123456789012-00000000000000000000000000000000.apps.googleusercontent.com";
const SHEET = "SYNTHETIC_finance_sheet_fixture_000000000001";
const services = {
  createAuth: () => {
    throw new Error("não deve criar auth antes do clique");
  },
  createSource: () => {
    throw new Error("não deve ler antes do clique");
  },
};

function render(path: string, config: Parameters<typeof parsePublicConfig>[0]) {
  const controller = new SessionController(services, parsePublicConfig(config));
  return renderToString(
    <SessionProvider controller={controller}>
      <MemoryRouter initialEntries={[path]}>
        <AppLayout />
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe("login direto", () => {
  const configured = { clientId: CLIENT, spreadsheetId: SHEET };

  it("tela inicial configurada oferece Entrar com Google desabilitado até o GIS carregar, e demo separada", () => {
    const html = render("/", configured);
    expect(html).toContain("Entrar com Google");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Entrar com Google/);
    expect(html).toContain("Ver demonstração");
    expect(html).toContain("dados fictícios");
    expect(html).not.toContain(CLIENT);
    expect(html).not.toContain(SHEET);
  });

  it("Configurações configuradas não têm campos de ID", () => {
    const html = render("/settings", configured);
    expect(html).toContain("já está configurado");
    // Only the optional e-mail hint and the remember choice exist; no client/spreadsheet ID fields.
    expect(html).not.toContain("ID do cliente");
    expect(html).not.toContain("ID da planilha");
    expect(html).not.toContain(SHEET);
    expect(html).toContain("Entrar com Google");
  });

  it("sem configuração: demo explícita e configuração técnica opcional", () => {
    const html = render("/settings", {});
    expect(html).toContain("<input");
    expect(render("/", {})).toContain("Ver demonstração");
  });

  it("configuração inválida mostra mensagem localizada e não oferece login", () => {
    const html = render("/", { clientId: CLIENT });
    expect(html).toContain("configuração publicada do login é inválida");
    expect(html).not.toMatch(/<button[^>]*>Entrar com Google/);
  });
});
