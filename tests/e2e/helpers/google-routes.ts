import type { Page } from "@playwright/test";
import { canonicalSheetsResponse, fakeGisScript } from "./synthetic-sheets";

/**
 * Routes the synthetic Google endpoints (GIS script, userinfo, Sheets). Only synthetic fixtures are
 * served; `denyFirstSheetsCall` makes the first Sheets request answer 403. Returns the Sheets URLs seen.
 */
export async function routeSyntheticGoogle(
  page: Page,
  options: { denyFirstSheetsCall?: boolean } = {},
): Promise<string[]> {
  const sheetsRequests: string[] = [];
  await page.route("https://accounts.google.com/gsi/client", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: fakeGisScript(),
    });
  });
  await page.route(
    "https://openidconnect.googleapis.com/v1/userinfo",
    async (route) => {
      await route.fulfill({
        json: {
          sub: "synthetic-sub",
          email: "fixture@example.com",
          email_verified: true,
        },
      });
    },
  );
  await page.route("https://sheets.googleapis.com/**", async (route) => {
    sheetsRequests.push(route.request().url());
    if (options.denyFirstSheetsCall && sheetsRequests.length === 1) {
      await route.fulfill({ status: 403, body: "" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(canonicalSheetsResponse(route.request().url())),
    });
  });
  return sheetsRequests;
}
