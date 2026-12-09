import { ensureGoogleIdentity } from "../shared/session/gis-loader";
import { createGoogleAuth } from "../auth/google-auth";
import { createGoogleSheetsDataSource } from "../data/google-sheets-data-source";
import type { SessionServices } from "../shared/session/ports";

/** Real adapters. clientId and spreadsheetId arrive at runtime from the user; nothing is hardcoded. */
export function createSessionServices(): SessionServices {
  return {
    prepare: ensureGoogleIdentity,
    createAuth: (clientId) => createGoogleAuth(clientId),
    createSource: (options) => createGoogleSheetsDataSource(options),
  };
}
