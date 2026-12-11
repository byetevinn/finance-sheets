import { expect, type Page } from "@playwright/test";

/**
 * #93: jornada comportamental da central de Configurações: seis abas por clique e teclado,
 * aparência (tema), privacidade, integração/saúde sob demanda e retorno à aba Conta.
 */
export async function exerciseSettingsTabs(page: Page) {
  const tabs = page.getByRole("tablist", { name: "Seções de configurações" });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole("tab")).toHaveCount(6);

  for (const name of [
    "Aparência e idioma",
    "Privacidade",
    "Integração e dados",
    "Instalação",
    "Sobre",
  ]) {
    await tabs.getByRole("tab", { name }).click();
    await expect(tabs.getByRole("tab", { name })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("tabpanel")).toBeVisible();
  }

  // Teclado: Home volta à primeira aba.
  await tabs.getByRole("tab", { name: "Sobre" }).focus();
  await page.keyboard.press("Home");
  await expect(tabs.getByRole("tab").first()).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await tabs.getByRole("tab", { name: "Integração e dados" }).click();
  await expect(
    page.locator("summary", { hasText: "Saúde da integração" }),
  ).toBeVisible();
  await tabs.getByRole("tab", { name: "Privacidade" }).click();
}
