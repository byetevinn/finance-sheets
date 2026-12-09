import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { LocaleContext } from "../../src/shared/i18n/locale-context";
import { createAccountStore } from "../../src/shared/session/account-preference";
import type { SessionServices } from "../../src/shared/session/ports";
import { parsePublicConfig } from "../../src/shared/session/public-config";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import { Privacy } from "../helpers/privacy";
import { AccountIdentityLine } from "../../src/shared/session/AccountMenu";
import { AccountActions } from "../../src/shared/session/AccountActions";
import { SyncControl } from "../../src/shared/session/SyncControl";
import { renderPage } from "../helpers/session-page";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";

const CLIENT =
  "123456789012-00000000000000000000000000000000.apps.googleusercontent.com";
const SHEET = "SYNTHETIC_finance_sheet_fixture_000000000001";
const HINT = "pessoa.ficticia@example.com";
const services: SessionServices = {
  createAuth: () => ({
    authorize: async () => {},
    getAccessToken: async () => "t",
    identity: async () => ({ sub: "sub-111", email: HINT }),
    signOut: () => {},
    getState: () => ({ status: "authorized" as const }),
    subscribe: () => () => {},
  }),
  createSource: () => ({ getSnapshot: async () => demoSnapshot }),
};

function loginHtml(remembered: boolean, personalHidden = false): string {
  const store = createAccountStore(null);
  if (remembered)
    store.write({
      v: 2,
      kind: "remember",
      sub: "sub-111",
      label: "p•••@example.com",
    });
  const c = new SessionController(
    services,
    parsePublicConfig({ clientId: CLIENT, spreadsheetId: SHEET }),
    { accounts: store },
  );
  return renderToString(
    <Privacy values={false} personal={personalHidden}>
      <SessionProvider controller={c}>
        <MemoryRouter>
          <AppLayout />
        </MemoryRouter>
      </SessionProvider>
    </Privacy>,
  ).replace(/<!-- -->/g, "");
}

describe("login com conta lembrada", () => {
  it("primeiro acesso: seletor padrão e lembrar desmarcado por padrão", () => {
    const html = loginHtml(false);
    expect(html).toContain("Entrar com Google");
    expect(html).toContain("Entrar automaticamente neste dispositivo");
    expect(html).not.toMatch(/type="checkbox"[^>]*checked/);
    expect(html).not.toContain("E-mail da conta Google (opcional)");
    expect(html).not.toContain("Usar outra conta");
  });

  it("com conta lembrada: Continuar, Usar outra conta e Esquecer; e-mail mascarado", () => {
    const html = loginHtml(true);
    expect(html).toContain("Continuar com Google");
    expect(html).toContain("Usar outra conta");
    expect(html).toContain("Esquecer conta neste dispositivo");
    expect(html).toContain("p•••@example.com");
    expect(html).not.toContain(HINT);
    expect(html).not.toContain("E-mail da conta Google (opcional)");
  });

  it("modo de privacidade pessoal oculta até o e-mail mascarado na tela de login", () => {
    const html = loginHtml(true, true);
    expect(html).toContain("Há uma conta lembrada neste dispositivo.");
    expect(html).not.toContain("example.com");
    expect(html).not.toContain("p•••");
  });
});

describe("sessão pronta: atualizar, conta e versão", () => {
  it("mostra Atualizar, horário real, menu de conta e a versão compilada no rodapé da sidebar", async () => {
    const html = await renderPage(demoSnapshot, "/", true, false);
    expect(html).toMatch(
      /aria-label="Atualizar dados\. Última atualização: \d{2}:\d{2}"/,
    );
    expect(html).toMatch(/aria-label="Conta(\. Ocultação ativa)?"/);
    expect(html.match(/data-testid="app-version"/g)).toHaveLength(1); // menu da conta fechado: só a sidebar
    expect(html).toMatch(/Versão \d+\.\d+\.\d+/);
  });

  it("em inglês: ações de conta, atualização e data seguem o idioma", async () => {
    const c = new SessionController(services, {
      status: "ok",
      config: { clientId: CLIENT, spreadsheetId: SHEET },
    });
    await c.connect({ remember: true });
    const html = renderToString(
      <Privacy values={false} personal={false}>
        <LocaleContext.Provider value="en">
          <SessionProvider controller={c}>
            <SyncControl />
            <AccountActions />
          </SessionProvider>
        </LocaleContext.Provider>
      </Privacy>,
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Switch account");
    expect(html).toContain("Forget account on this device");
    expect(html).toContain("Revokes the app&#x27;s authorization");
    expect(html).toMatch(
      /aria-label="Refresh data\. Last updated: \d{2}:\d{2}"/,
    );
    expect(html).toContain("Remembered account: p•••@example.com");
  });
});

describe("identidade verificada no menu da conta (#88)", () => {
  const line = async (personalHidden: boolean, connect = true) => {
    const c = new SessionController(services, {
      status: "ok",
      config: { clientId: CLIENT, spreadsheetId: SHEET },
    });
    if (connect) await c.connect({ remember: true });
    return renderToString(
      <Privacy values={false} personal={personalHidden}>
        <SessionProvider controller={c}>
          <AccountIdentityLine />
        </SessionProvider>
      </Privacy>,
    );
  };
  it("mostra o e-mail completo da sessão verificada apenas com identificação visível", async () => {
    const shown = await line(false);
    expect(shown).toContain(HINT);
    expect(shown).toContain("Conta verificada");
    const hidden = await line(true);
    expect(hidden).not.toContain(HINT);
    expect(hidden).not.toContain("example.com");
    expect(hidden).toContain("Identificação oculta");
  });
  it("fora da sessão não há identidade real", async () => {
    expect(await line(false, false)).not.toContain("example.com");
  });
});
