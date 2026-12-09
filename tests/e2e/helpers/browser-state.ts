import type { Page } from "@playwright/test";

/** URLs of every request stored in any Cache Storage cache of the page (service worker audit). */
export function listCachedUrls(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      urls.push(...(await cache.keys()).map((r) => r.url));
    }
    return urls;
  });
}

/** Seeds a legacy (v2) synthetic "remember" account record that carries the obsolete `noAuto` block. */
export async function seedLegacyNoAutoAccount(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.setItem(
      "finance-sheets:account:v1",
      JSON.stringify({
        v: 2,
        kind: "remember",
        sub: "synthetic-sub",
        label: "f•••@example.com",
        noAuto: true,
      }),
    );
    location.hash = "#/";
  });
}
