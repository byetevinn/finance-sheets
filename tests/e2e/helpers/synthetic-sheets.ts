import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sheetSchemas } from "../../../src/data/sheets/schema";

const template = JSON.parse(
  readFileSync(resolve("src/data/fixtures/template-sintetico.json"), "utf8"),
) as { sheets: Record<string, unknown[][]> };

export const SYNTHETIC_CLIENT_ID =
  "123456789012-00000000000000000000000000000000.apps.googleusercontent.com";
export const SYNTHETIC_SPREADSHEET_ID =
  "SYNTHETIC_finance_sheet_fixture_000000000001";

export const AMOUNT_RE = /R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/;
export const PERSON_SENTINEL_RE = /Ana Exemplo|Bruno Teste|Carla Modelo/;
export const DESC_SENTINEL_RE =
  /Compra parcelada fictícia|Acordo flexível fictício|Grupo fictício Ana/;

/**
 * Explicit MOCK of the GIS callbacks (never real Google): it proves this app's logic only.
 * `window.__gisMode` selects the outcome ("grant" | "blocked" | "interaction") and every request is
 * recorded in `window.__gisCalls` so tests can assert login_hint/prompt.
 */
export function fakeGisScript(token = "synthetic-token", expiresIn = 3600) {
  return `
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: function (cfg) {
            return {
              requestAccessToken: function () {
                window.__gisCalls = (window.__gisCalls || []).concat([
                  { hint: cfg.login_hint, prompt: cfg.prompt }
                ]);
                var mode = window.__gisMode || "grant";
                if (mode === "blocked") cfg.error_callback({ type: "popup_failed_to_open" });
                else if (mode === "interaction") cfg.callback({ error: "interaction_required" });
                else cfg.callback({ scope: "https://www.googleapis.com/auth/spreadsheets.readonly openid https://www.googleapis.com/auth/userinfo.email", access_token: "${token}", expires_in: ${expiresIn} });
              }
            };
          },
          revoke: function (_t, cb) { if (cb) cb(); }
        }
      }
    };
  `;
}

export function canonicalSheetsResponse(url: string) {
  // Cópia profunda: chamadores (ex.: corrupção intencional de cabeçalho) nunca alteram o modelo.
  const sheets = structuredClone(template.sheets) as Record<
    string,
    unknown[][]
  >;
  const request = new URL(url);
  if (!request.pathname.endsWith("/values:batchGet"))
    return {
      sheets: sheetSchemas.map((schema) => ({
        properties: {
          title: schema.name,
          sheetType: "GRID",
          gridProperties: { rowCount: 2000, columnCount: 32 },
        },
      })),
    };
  const ranges = request.searchParams.getAll("ranges");
  return {
    spreadsheetId: SYNTHETIC_SPREADSHEET_ID,
    valueRanges: sheetSchemas.map((schema, index) => ({
      range: ranges[index],
      values: sheets[schema.name] ?? [[...schema.headers]],
    })),
  };
}
