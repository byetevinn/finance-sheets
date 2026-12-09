import { expect, type Page } from "@playwright/test";

/** Busca, categoria e atalho global na tela de atalhos (extraído da jornada 1 para respeitar o limite de linhas). */
export async function exerciseShortcuts(page: Page) {
  const shortcutSearch = page.getByRole("searchbox", {
    name: "Buscar atalhos",
  });
  await shortcutSearch.fill("⌘K");
  await expect(page.getByText("Abrir busca global")).toBeVisible();
  await shortcutSearch.fill("privacidade");
  await expect(page.getByText("Ocultar ou mostrar valores")).toBeVisible();
  await shortcutSearch.fill("");
  const category = page.getByRole("combobox", { name: "Categoria" });
  await category.click();
  await page.getByRole("option", { name: "Privacidade" }).click();
  await expect(page.getByText("Ocultar ou mostrar valores")).toBeVisible();
  await expect(page.getByText("Abrir busca global")).toHaveCount(0);
  await category.click();
  await page.getByRole("option", { name: "Todas as categorias" }).click();
  await shortcutSearch.focus();
  await page.keyboard.press("Control+k");
  const searchDialog = page.getByRole("dialog");
  await expect(searchDialog).toBeVisible();
  await searchDialog.getByRole("combobox").dispatchEvent("keydown", {
    key: "Escape",
    isComposing: true,
    bubbles: true,
  });
  await expect(searchDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(searchDialog).toHaveCount(0);
  await expect(shortcutSearch).toBeFocused();
  await shortcutSearch.fill("não existe");
  await expect(
    page.getByText("Nenhum atalho encontrado para esta busca."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();
}
