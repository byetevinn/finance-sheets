import { expect, type Page } from "@playwright/test";
import { canonicalSheetsResponse } from "./synthetic-sheets";
import { sheetSchemas } from "../../../src/data/sheets/schema";

/**
 * #60 checks against the explicit GIS MOCK (see fakeGisScript): they prove this app's logic for
 * version, refresh, controlled recovery, switch and logout. They do NOT prove real Google behaviour.
 */
export async function assertSessionContinuity(page: Page): Promise<void> {
  // Responsive: header (refresh + account) and version fit from 320 px to desktop, in both themes
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.classList.toggle("dark", t === "dark"),
      theme,
    );
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        ),
        `overflow at ${width}px (${theme})`,
      ).toBe(false);
      if (width < 768) {
        await page.getByRole("button", { name: /^Conta(?!s)/ }).click();
        await expect(
          page.getByRole("button", { name: "Sair e limpar dados" }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Configurações" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
      } else {
        await expect(
          page.getByTestId("app-version").filter({ visible: true }),
        ).toBeVisible();
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  await expect(page.getByTestId("app-version").first()).toContainText(
    /Versão \d+\.\d+\.\d+/,
  );
  const gisCalls = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __gisCalls?: { hint?: string; prompt?: string }[];
          }
        ).__gisCalls ?? [],
    );
  const beforeRefresh = (await gisCalls()).length;
  await page.getByRole("button", { name: "Atualizar dados" }).click();
  await expect(
    page.getByRole("button", {
      name: /Atualizar dados\. Última atualização: \d{2}:\d{2}/,
    }),
  ).toBeVisible();
  expect((await gisCalls()).length).toBe(beforeRefresh); // refresh never re-authorizes

  // F5 with a remembered account: one controlled attempt (prompt none), no click needed
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("main")).toContainText("R$ 75,00");
  expect((await gisCalls()).at(-1)).toMatchObject({ prompt: "none" });
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).toContain("finance-sheets:account:v1");
  expect(stored).not.toContain("synthetic-token");
  expect(stored).not.toContain("R$");

  // Switch account: explicit chooser, never reusing the old hint
  await page.getByRole("button", { name: "Conta", exact: true }).click();
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("tab", { name: "Sobre" }).click();
  await expect(
    page.getByRole("region", { name: "Sobre" }).getByTestId("app-version"),
  ).toContainText(/Versão \d/);
  await page.getByRole("tab", { name: "Conta e sessão" }).click();
  await page.getByRole("button", { name: "Trocar conta" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Início" })
    .first()
    .click();
  await expect(page.locator("main")).toContainText("R$ 75,00");
  expect((await gisCalls()).at(-1)).toMatchObject({
    prompt: "select_account",
    hint: undefined,
  });

  // Logout blocks automatic re-entry even after reload
  await page.getByRole("button", { name: "Conta", exact: true }).click();
  await page.getByRole("button", { name: "Sair e limpar dados" }).click();
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.getByRole("button", { name: "Entrar com Google" }),
  ).toBeVisible();
  expect(await gisCalls()).toHaveLength(0);
  expect(await page.locator("main").innerText()).not.toContain("R$ 75,00");

  await page.route("https://sheets.googleapis.com/**", async (route) => {
    const payload = canonicalSheetsResponse(route.request().url());
    if (payload.valueRanges) {
      const index = sheetSchemas.findIndex((sheet) => sheet.key === "history");
      payload.valueRanges[index].values[0][0] = "coluna ausente";
    }
    await route.fulfill({ json: payload });
  });
  await page.getByRole("button", { name: "Entrar com Google" }).click();
  await expect(page.locator("main")).toContainText(
    "Dados parcialmente indisponíveis",
  );
  await page.goto("/#/receivables");
  await expect(page.locator("main")).toContainText("Módulo indisponível");
  await expect(page.getByRole("button", { name: "Copiar resumo" })).toHaveCount(
    0,
  );
  await page.goto("/#/payables");
  await expect(page.locator("main")).not.toContainText("Módulo indisponível");
}
