import { expect, test } from "@playwright/test";
import { sheetSchemas } from "../../src/data/sheets/schema";

const AMOUNT_RE = /R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/;

function fakeGisScript(token = "synthetic-token", expiresIn = 3600) {
  return `
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: function (cfg) {
            return {
              requestAccessToken: function () {
                cfg.callback({ access_token: "${token}", expires_in: ${expiresIn} });
              }
            };
          },
          revoke: function (_t, cb) { if (cb) cb(); }
        }
      }
    };
  `;
}

test.describe("critical synthetic flows", () => {
  test("1. desktop demo navigation, hash routes, refresh, and i18n/theme toggles", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    await expect(
      page.getByText(/Demonstração com dados fictícios/),
    ).toBeVisible();
    await expect(page.getByText(/Avisos de consistência/)).toHaveCount(0);

    for (const [label, hash] of [
      ["Recebíveis", "#/receivables"],
      ["A pagar", "#/payables"],
      ["Eventos", "#/events"],
      ["Configurações", "#/settings"],
      ["Início", "#/"],
    ] as const) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: label })
        .click();
      await expect(page).toHaveURL(new RegExp(`${hash.replace("#", "#")}$`));
    }

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Ver demonstração" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByRole("button", { name: "View demo" })).toBeVisible();
    await page.getByRole("button", { name: "PT-BR", exact: true }).click();

    await page.getByRole("button", { name: /Escuro/ }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("button", { name: /Claro/ }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("2. global privacy mode hides values across routes, persists boolean-only across reload/tab, and reveals", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    await page.getByRole("button", { name: "Ocultar valores" }).click();

    for (const hash of ["/#/", "/#/receivables", "/#/payables", "/#/events"]) {
      await page.goto(hash);
      const bodyText = await page.locator("main").innerText();
      expect(bodyText).not.toMatch(AMOUNT_RE);
    }

    await page.goto("/#/");
    await expect(
      page.getByText(/Gráfico oculto para proteger os valores/),
    ).toBeVisible();

    const storageSnapshot = await page.evaluate(() => ({ ...localStorage }));
    expect(storageSnapshot["fs.hideFinancialValues"]).toBe("1");
    for (const [key, value] of Object.entries(storageSnapshot)) {
      expect(["fs.hideFinancialValues", "fs.theme", "fs.locale"]).toContain(
        key,
      );
      expect(value).not.toMatch(AMOUNT_RE);
    }

    await page.reload();
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    await expect(page.locator("main")).not.toHaveText(AMOUNT_RE);

    const secondTab = await context.newPage();
    await secondTab.goto("/#/");
    await secondTab.getByRole("button", { name: "Ver demonstração" }).click();
    await expect(secondTab.locator("main")).not.toHaveText(AMOUNT_RE);
    await secondTab.close();

    await page.getByRole("button", { name: "Mostrar valores" }).click();
    const revealedText = await page.locator("main").innerText();
    expect(revealedText).toMatch(AMOUNT_RE);
  });

  test("3. simulated Google auth in Settings handles 403 denial, authorized empty snapshot, and sign-out cleanup", async ({
    page,
  }) => {
    await page.route(
      "https://accounts.google.com/gsi/client",
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/javascript",
          body: fakeGisScript(),
        });
      },
    );

    let callCount = 0;
    const emptyRanges = sheetSchemas.map((s) => ({ values: [[...s.headers]] }));
    await page.route("https://sheets.googleapis.com/**", async (route) => {
      callCount++;
      if (callCount === 1) {
        await route.fulfill({ status: 403, body: "" });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ valueRanges: emptyRanges }),
        });
      }
    });

    await page.goto("/#/settings", { waitUntil: "networkidle" });
    const clientInput = page.getByLabel("ID do cliente OAuth do Google");
    const sheetInput = page.getByLabel("ID da planilha");
    await clientInput.fill("synthetic-client");
    await expect(clientInput).toHaveValue("synthetic-client");
    await sheetInput.fill("synthetic-sheet");
    await expect(sheetInput).toHaveValue("synthetic-sheet");
    await page.getByRole("button", { name: "Salvar configuração" }).click();
    await expect(
      page.getByRole("button", { name: "Entrar com Google" }),
    ).toBeEnabled();

    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await expect(
      page.getByText(/Acesso negado pela conta Google/),
    ).toBeVisible();

    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await expect(
      page.getByText(/Conectado\. Os dados estão só na memória/),
    ).toBeVisible();

    await page.getByRole("button", { name: "Sair e limpar dados" }).click();
    await expect(
      page.getByText(/Sessão encerrada; dados removidos da memória/),
    ).toBeVisible();

    const stored = await page.evaluate(() =>
      JSON.stringify({ local: localStorage, session: sessionStorage }),
    );
    expect(stored).not.toContain("synthetic-token");
    expect(stored).not.toContain("synthetic-client");
    expect(stored).not.toContain("synthetic-sheet");
  });

  test("4. mobile viewport touch/keyboard and PWA shell cache without private APIs", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/", { waitUntil: "networkidle" });

    const demoBtn = page.getByRole("button", { name: "Ver demonstração" });
    await expect(demoBtn).toBeVisible();
    await demoBtn.press("Enter");
    await expect(
      page.getByText(/Demonstração com dados fictícios/),
    ).toBeVisible();

    const cacheKeys = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls: string[] = [];
      for (const name of names) {
        const cache = await caches.open(name);
        const reqs = await cache.keys();
        urls.push(...reqs.map((r) => r.url));
      }
      return urls;
    });
    for (const url of cacheKeys) {
      expect(url).not.toMatch(/googleapis\.com|accounts\.google\.com/);
    }

    await context.setOffline(true);
    await expect(page.locator("main")).toBeVisible();
    await context.setOffline(false);
  });
});
