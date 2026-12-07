import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../demo-snapshot";
import type { AuthPort, SessionServices, SourcePort } from "../ports";
import {
  extractSpreadsheetId,
  parsePublicConfig,
  type PublicConfigResult,
} from "../public-config";
import { SessionController } from "../session-controller";

// Identificadores sintéticos e públicos por contrato; nenhum valor real.
const CLIENT =
  "123456789012-00000000000000000000000000000000.apps.googleusercontent.com";
const SHEET = "SYNTHETIC_finance_sheet_fixture_000000000001";

describe("contrato de configuração pública", () => {
  it("par completo e válido é aceito, com trim", () => {
    expect(
      parsePublicConfig({
        clientId: ` ${CLIENT} `,
        spreadsheetId: ` ${SHEET}\n`,
      }),
    ).toEqual({
      status: "ok",
      config: { clientId: CLIENT, spreadsheetId: SHEET },
    });
  });

  it("ausente (vazio ou só espaços) vira demo; nunca conexão parcial", () => {
    expect(parsePublicConfig({})).toEqual({ status: "absent" });
    expect(parsePublicConfig({ clientId: " ", spreadsheetId: "" })).toEqual({
      status: "absent",
    });
    expect(parsePublicConfig({ clientId: CLIENT })).toEqual({
      status: "invalid",
      issue: "partial",
    });
    expect(parsePublicConfig({ spreadsheetId: SHEET })).toEqual({
      status: "invalid",
      issue: "partial",
    });
  });

  it("rejeita Client ID implausível, ID de planilha inválido e URL no build", () => {
    expect(
      parsePublicConfig({ clientId: "abc", spreadsheetId: SHEET }),
    ).toEqual({
      status: "invalid",
      issue: "client-id",
    });
    expect(
      parsePublicConfig({
        clientId: CLIENT,
        spreadsheetId: `https://docs.google.com/spreadsheets/d/${SHEET}/edit`,
      }),
    ).toEqual({ status: "invalid", issue: "spreadsheet-id" });
    expect(
      parsePublicConfig({ clientId: CLIENT, spreadsheetId: "curto" }),
    ).toEqual({
      status: "invalid",
      issue: "spreadsheet-id",
    });
  });

  it("entrada manual aceita ID ou URL https do Sheets e extrai o ID", () => {
    expect(extractSpreadsheetId(SHEET)).toBe(SHEET);
    expect(
      extractSpreadsheetId(
        `https://docs.google.com/spreadsheets/d/${SHEET}/edit#gid=0`,
      ),
    ).toBe(SHEET);
    expect(
      extractSpreadsheetId(`http://docs.google.com/spreadsheets/d/${SHEET}`),
    ).toBeNull();
    expect(
      extractSpreadsheetId(`https://evil.example/spreadsheets/d/${SHEET}`),
    ).toBeNull();
    expect(extractSpreadsheetId("x y")).toBeNull();
  });
});

describe("sessão com configuração publicada", () => {
  const calls: string[] = [];
  const auth: AuthPort = {
    authorize: async () => {},
    getAccessToken: async () => "token-ficticio",
    signOut: () => {},
    getState: () => ({ status: "authorized" }),
    subscribe: () => () => {},
  };
  const source: SourcePort = { getSnapshot: async () => demoSnapshot };
  const services: SessionServices = {
    createAuth: (id) => (calls.push(id), auth),
    createSource: (o) => (calls.push(o.spreadsheetId), source),
  };
  const published: PublicConfigResult = parsePublicConfig({
    clientId: CLIENT,
    spreadsheetId: SHEET,
  });

  it("começa vazia, sem requisição até o usuário autorizar", () => {
    calls.length = 0;
    const c = new SessionController(services, published);
    expect(c.getState().phase).toBe("idle");
    expect(c.getState().snapshot).toBeNull();
    expect(calls).toEqual([]);
    expect(c.hasPublishedConfig).toBe(true);
  });

  it("configure manual nunca sobrescreve a configuração publicada", async () => {
    calls.length = 0;
    const c = new SessionController(services, published);
    c.configure({ clientId: "outro", spreadsheetId: "outra" });
    await c.connect();
    expect(calls).toEqual([CLIENT, SHEET]);
  });

  it("logout mantém a configuração pública e permite novo login sem digitar nada", async () => {
    const c = new SessionController(services, published);
    await c.connect();
    expect(c.getState().phase).toBe("ready");
    c.signOut();
    expect(c.getState()).toMatchObject({ phase: "signed-out", snapshot: null });
    expect(c.isConfigured).toBe(true);
    await c.connect();
    expect(c.getState().phase).toBe("ready");
  });

  it("configuração inválida ou ausente não conecta e mantém a demo disponível", async () => {
    for (const bad of [
      parsePublicConfig({ clientId: CLIENT }),
      parsePublicConfig({}),
    ]) {
      const c = new SessionController(services, bad);
      expect(c.hasPublishedConfig).toBe(false);
      await c.connect();
      expect(c.getState()).toMatchObject({ phase: "error", snapshot: null });
      c.startDemo();
      expect(c.getState().mode).toBe("demo");
    }
  });
});
