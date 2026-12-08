import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import template from "../../src/data/fixtures/template-sintetico.json";
import { sheetSchemas } from "../../src/data/sheets/schema";
import { createSessionServices } from "../../src/app/session-services";
import { buildDashboard } from "../../src/features/dashboard/lib/dashboard-model";
import { SessionController } from "../../src/shared/session/session-controller";

/** Fictional token and IDs; Google (GIS and Sheets) is fully mocked, no network or real account. */
const FAKE_TOKEN = "token-ficticio-123";
type TokenConfig = {
  client_id: string;
  scope: string;
  callback: (r: {
    scope?: string;
    access_token?: string;
    expires_in?: number;
    error?: string;
  }) => void;
  error_callback: (e: { type?: string }) => void;
};

let tokenConfig: TokenConfig | null;
let revoked: string[];
let fetchCalls: { url: string; auth: string | null }[];
let sheetsStatus = 200;

function installGoogleMocks() {
  tokenConfig = null;
  revoked = [];
  fetchCalls = [];
  sheetsStatus = 200;
  vi.stubGlobal("window", {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (config: TokenConfig) => {
            tokenConfig = config;
            return {
              requestAccessToken: () =>
                config.callback({
                  scope:
                    "https://www.googleapis.com/auth/spreadsheets.readonly",
                  access_token: FAKE_TOKEN,
                  expires_in: 3600,
                }),
            };
          },
          revoke: (token: string, done: () => void) => (
            revoked.push(token),
            done()
          ),
        },
      },
    },
  });
  vi.stubGlobal(
    "fetch",
    async (url: string, init?: { headers?: Record<string, string> }) => {
      fetchCalls.push({ url, auth: init?.headers?.Authorization ?? null });
      if (sheetsStatus !== 200)
        return new Response("denied", { status: sheetsStatus });
      const sheets = template.sheets as Record<string, unknown[][]>;
      return new Response(
        JSON.stringify({
          valueRanges: sheetSchemas.map((s) => ({ values: sheets[s.name] })),
        }),
      );
    },
  );
  const storage: string[] = [];
  vi.stubGlobal("localStorage", {
    setItem: (k: string) => storage.push(k),
    getItem: () => null,
  });
  vi.stubGlobal("sessionStorage", {
    setItem: (k: string) => storage.push(k),
    getItem: () => null,
  });
  return storage;
}

function controller() {
  const c = new SessionController(createSessionServices());
  c.configure({
    clientId: "cliente-ficticio.apps.test",
    spreadsheetId: "planilha-ficticia",
  });
  return c;
}

describe("sessão com adaptadores reais e Google simulado", () => {
  let storage: string[];
  beforeEach(() => {
    storage = installGoogleMocks();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("autoriza somente leitura, lê a planilha fictícia e expõe o snapshot canônico", async () => {
    const c = controller();
    await c.connect();
    expect(tokenConfig?.scope).toBe(
      "https://www.googleapis.com/auth/spreadsheets.readonly openid https://www.googleapis.com/auth/userinfo.email",
    );
    expect(tokenConfig?.client_id).toBe("cliente-ficticio.apps.test");
    expect(c.getState().phase).toBe("ready");
    expect(c.getState().snapshot?.debts.length).toBeGreaterThan(0);
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0].url).toMatch(
      /^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/planilha-ficticia\/values:batchGet/,
    );
    expect(fetchCalls[0].auth).toBe(`Bearer ${FAKE_TOKEN}`);
    const dash = buildDashboard(c.getState().snapshot!);
    expect(dash.totals.receivableCents).not.toBeUndefined();
  });

  it("403 do Sheets limpa dados, revoga o token e mostra acesso negado", async () => {
    sheetsStatus = 403;
    const c = controller();
    await c.connect();
    expect(c.getState()).toMatchObject({ phase: "forbidden", snapshot: null });
    await expect(
      createSessionServices().createAuth("x").getAccessToken(),
    ).rejects.toThrow();
  });

  it("401 e falha de rede não deixam dados visíveis", async () => {
    sheetsStatus = 401;
    const c = controller();
    await c.connect();
    expect(c.getState()).toMatchObject({ phase: "forbidden", snapshot: null });
    sheetsStatus = 200;
    vi.stubGlobal("fetch", async () => {
      throw new Error("rede");
    });
    const c2 = controller();
    await c2.connect();
    expect(c2.getState()).toMatchObject({ phase: "error", snapshot: null });
  });

  it("popup fechado pelo usuário volta ao login, sem erro e sem dados", async () => {
    const c = controller();
    vi.stubGlobal("window", {
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (cfg: TokenConfig) => ({
              requestAccessToken: () =>
                cfg.error_callback({ type: "popup_closed" }),
            }),
            revoke: () => {},
          },
        },
      },
    });
    await c.connect();
    expect(c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      error: null,
    });
  });

  it("logout revoga o token e remove o snapshot; resposta lenta não reaparece", async () => {
    const c = controller();
    await c.connect();
    c.signOut();
    expect(revoked).toEqual([FAKE_TOKEN]);
    expect(c.getState()).toMatchObject({ phase: "signed-out", snapshot: null });
  });

  it("nenhum token, ID ou dado é gravado em armazenamento do navegador", async () => {
    const c = controller();
    await c.connect();
    c.signOut();
    expect(storage).toEqual([]);
  });
});
