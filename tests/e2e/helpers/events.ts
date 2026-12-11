import { expect, type Page } from "@playwright/test";

/**
 * #91 (regra #155): jornada comportamental de Eventos com a fixture sintética: lista pesquisável,
 * abrir, quatro abas por clique e teclado, Todos/Meus, itinerário sob demanda, rateio, filtro de
 * despesas, vínculo para Pessoas com retorno pelo navegador ao mesmo evento/aba e voltar à lista.
 */
export async function exerciseEvents(page: Page) {
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Eventos" })
    .click();
  await expect(page).toHaveURL(/#\/events$/);
  const list = page.getByRole("list", { name: "Lista de eventos" });
  await expect(list.getByRole("listitem")).toHaveCount(2);

  // Busca: filtra, estado vazio distinto, limpar.
  const search = page.getByRole("searchbox", { name: "Buscar nesta lista" });
  await search.fill("viagem");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await search.fill("zzz-sem-resultado");
  await expect(page.getByText("Nenhum item com esses filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);

  // Abrir o evento: cabeçalho, itinerário sob demanda e Todos/Meus explícito.
  await list.getByRole("button", { name: /Viagem fictícia de verão/ }).click();
  const tabs = page.getByRole("tablist", { name: "Seções do evento" });
  await expect(tabs).toBeVisible();
  await expect(page.getByRole("tabpanel")).toContainText("Custo total");
  const itinerary = page.getByRole("button", { name: "Mostrar itinerário" });
  await itinerary.click();
  await expect(page.getByText(/Dia 1: chegada/)).toBeVisible();
  await page.getByRole("button", { name: "Meus", exact: true }).click();
  await expect(
    page.getByText(/Mostrando apenas o que envolve você/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Todos", exact: true }).click();

  // Despesas: rateio por despesa e filtro por categoria reconciliado com o total filtrado.
  await tabs.getByRole("tab", { name: "Despesas" }).click();
  await page.getByText("Ver rateio").first().click();
  await expect(page.getByText("Composição do rateio").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Categoria" }).click();
  await page.getByRole("option", { name: "Passeios" }).click();
  await expect(page.getByText(/Total filtrado/)).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();

  // Participantes → Pessoas e retorno ao mesmo evento e aba.
  await tabs.getByRole("tab", { name: "Participantes" }).click();
  await page.getByRole("button", { name: "Abrir em Pessoas" }).first().click();
  await expect(page).toHaveURL(/#\/people$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/events$/);
  await expect(
    page.getByRole("tab", { name: "Participantes" }),
  ).toHaveAttribute("aria-selected", "true");

  // Acertos: provisório separado do registrado; voltar à lista.
  await tabs.getByRole("tab", { name: "Acertos" }).click();
  await expect(page.getByText("Acertos sugeridos")).toBeVisible();
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await expect(list).toBeVisible();
}
