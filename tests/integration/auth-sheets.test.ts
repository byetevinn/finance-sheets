import { afterEach, expect, it, vi } from "vitest";
import { createGoogleAuth } from "../../src/auth/google-auth";
import { createGoogleSheetsDataSource } from "../../src/data/google-sheets-data-source";
import { sheetSchemas } from "../../src/data/sheets/schema";
import { syntheticResponse } from "../../src/data/tests/mock-sheets";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("uses a synthetic in-memory token for a read-only mocked snapshot and clears it after a denial", async () => {
  let respond!: (response: {
    scope: string;
    access_token: string;
    expires_in: number;
  }) => void;
  vi.stubGlobal("window", {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (config: { callback: typeof respond }) => {
            respond = config.callback;
            return { requestAccessToken() {} };
          },
          revoke() {},
        },
      },
    },
  });
  const auth = createGoogleAuth("synthetic-client");
  const pending = auth.authorize();
  respond({
    scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
    access_token: "synthetic-token",
    expires_in: 60,
  });
  await pending;
  const ranges = sheetSchemas.map((schema) => ({
    values: [[...schema.headers]],
  }));
  let count = 0;
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    expect(init.cache).toBe("no-store");
    if (++count > 3) return new Response(null, { status: 403 });
    return new Response(
      JSON.stringify(syntheticResponse(url, ranges, "synthetic-spreadsheet")),
      { status: 200 },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  const source = createGoogleSheetsDataSource({
    spreadsheetId: "synthetic-spreadsheet",
    getAccessToken: auth.getAccessToken,
  });
  expect((await source.getSnapshot()).people).toEqual([]);
  expect(
    (fetchMock.mock.calls[0][1].headers as Record<string, string>)
      .Authorization,
  ).toBe("Bearer synthetic-token");
  await expect(source.getSnapshot()).rejects.toThrow("403");
  // The consuming session must explicitly invalidate authentication on denial.
  auth.invalidate(403);
  await expect(auth.getAccessToken()).rejects.toThrow();
  expect(auth.getState().status).toBe("error");
});
