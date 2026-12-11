import { expect, type Page } from "@playwright/test";

/**
 * #129/#149: cópia compartilhável da pessoa (posição bilateral e histórico) com a fixture de
 * demonstração: abrir o diálogo, trocar recorte/tipo, conferir a prévia, copiar de verdade para a
 * área de transferência do navegador e ocultar a identificação com o diálogo aberto (contexto descartado).
 */
export async function exercisePersonCopy(page: Page) {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Pessoas" })
    .click();
  const list = page.getByRole("list", { name: "Lista de pessoas" });
  await list.getByRole("button", { name: /Ana Exemplo/ }).click();
  await page.getByRole("button", { name: "Copiar para compartilhar" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Compartilhar com esta pessoa",
  });
  await expect(dialog).toBeVisible();

  // Posição bilateral: todo saldo em aberto, texto original para leitura.
  await dialog.getByText("Todos em aberto", { exact: true }).click();
  await dialog.getByRole("button", { name: "Ver texto original" }).click();
  const preview = dialog.getByLabel("Prévia");
  await expect(preview).toHaveValue(/A receber de você/);
  await expect(preview).toHaveValue(/Tenho a pagar/);
  await expect(preview).toHaveValue(/Total a receber: R\$\s2\.200,00/);
  await expect(preview).toHaveValue(/Total a pagar: R\$\s0,00/);
  await expect(preview).toHaveValue(/você me deve R\$\s2\.200,00/);
  await expect(preview).toHaveValue(/Nenhuma compensação/);
  const bilateral = await preview.inputValue();
  expect(bilateral).not.toContain("Bruno Teste");

  // Cópia explícita: a área de transferência recebe exatamente a prévia.
  await dialog.getByRole("button", { name: "Copiar texto" }).click();
  await expect(dialog.getByText(/Resumo copiado/)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    bilateral,
  );

  // Histórico: período personalizado e modo completo; saldo atual separado.
  await dialog.getByText("Histórico financeiro", { exact: true }).click();
  await dialog.getByText("Completo", { exact: true }).click();
  await dialog.getByRole("button", { name: "Ver texto original" }).click();
  await expect(dialog.getByLabel("Prévia")).toHaveValue(
    /Histórico financeiro — Ana Exemplo/,
  );
  await expect(dialog.getByLabel("Prévia")).toHaveValue(
    /não faz parte do histórico do período/,
  );
  await dialog.getByText("Período personalizado", { exact: true }).click();
  await expect(dialog.getByRole("combobox", { name: "De" })).toBeVisible();

  // Ocultar a identificação com o diálogo aberto: o contexto da pessoa é descartado, sem vazar texto.
  await page.keyboard.press("Alt+Shift+P");
  await expect(dialog).toHaveCount(0);
  expect(await page.locator("main").innerHTML()).not.toContain("Ana Exemplo");
  await page.keyboard.press("Alt+Shift+P");
  await expect(page.getByText(/Resumo copiado/)).toHaveCount(0);
  await expect(
    page.getByRole("tablist", { name: "Seções da pessoa" }),
  ).toHaveCount(0);
}
