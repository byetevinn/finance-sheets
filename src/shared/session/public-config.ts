import type { PrivateConfig } from "./ports";

/**
 * Public application configuration (OAuth client ID + spreadsheet ID). Both identifiers are PUBLIC:
 * they ship in the bundle. Never put a client secret, API key or token here.
 */
export type PublicConfigIssue = "partial" | "client-id" | "spreadsheet-id";

export type PublicConfigResult =
  | { status: "absent" }
  | { status: "invalid"; issue: PublicConfigIssue }
  | { status: "ok"; config: PrivateConfig };

const CLIENT_ID = /^\d{6,}-[a-z0-9]{16,}\.apps\.googleusercontent\.com$/;
const SHEET_ID = /^[A-Za-z0-9_-]{20,}$/;
const SHEET_URL =
  /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:[/?#].*)?$/;

export const isClientId = (v: string): boolean => CLIENT_ID.test(v);

/** Accepts a bare ID or (runtime manual entry only) a Google Sheets URL; returns null if invalid. */
export function extractSpreadsheetId(input: string): string | null {
  const value = input.trim();
  const id = SHEET_URL.exec(value)?.[1] ?? value;
  return SHEET_ID.test(id) ? id : null;
}

/** Build-time values: complete pair, trimmed, no URL. Never yields a partial connection. */
export function parsePublicConfig(raw: {
  clientId?: string;
  spreadsheetId?: string;
}): PublicConfigResult {
  const clientId = raw.clientId?.trim() ?? "";
  const spreadsheetId = raw.spreadsheetId?.trim() ?? "";
  if (!clientId && !spreadsheetId) return { status: "absent" };
  if (!clientId || !spreadsheetId)
    return { status: "invalid", issue: "partial" };
  if (!isClientId(clientId)) return { status: "invalid", issue: "client-id" };
  if (!SHEET_ID.test(spreadsheetId))
    return { status: "invalid", issue: "spreadsheet-id" };
  return { status: "ok", config: { clientId, spreadsheetId } };
}

export function readBuildConfig(): PublicConfigResult {
  return parsePublicConfig({
    clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
    spreadsheetId: import.meta.env.VITE_SPREADSHEET_ID,
  });
}
