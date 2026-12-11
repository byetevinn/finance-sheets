import { expect, type Page } from "@playwright/test";
import {
  AMOUNT_RE,
  DESC_SENTINEL_RE,
  PERSON_SENTINEL_RE,
} from "./synthetic-sheets";

const nav = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("button", { name });

/**
 * #92 (regra #155): jornada comportamental da Central de Pessoas com a fixture sintética de
 * demonstração: abrir, buscar, abrir pessoa, trocar de aba por clique e teclado, vínculo para
 * outra tela, retorno pelo navegador, fechar por Escape e reabrir. `pageerror` é observado pela
 * fixture do teste.
 */
export async function exercisePeople(page: Page) {
  await nav(page, "Pessoas").click();
  await expect(page).toHaveURL(/#\/people$/);
  const list = page.getByRole("list", { name: "Lista de pessoas" });
  await expect(list).toBeVisible();
  await expect(list.getByRole("listitem")).not.toHaveCount(0);

  // Busca: filtra, estado vazio distinto, limpar.
  const search = page.getByRole("searchbox", { name: "Buscar nesta lista" });
  await search.fill("bruno");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await search.fill("zzz-sem-resultado");
  await expect(page.getByText("Nenhum item com esses filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(search).toHaveValue("");

  // Abrir pessoa e percorrer as quatro seções (clique e teclado).
  await list.getByRole("button", { name: /Ana Exemplo/ }).click();
  const tabs = page.getByRole("tablist", { name: "Seções da pessoa" });
  await expect(tabs).toBeVisible();
  await expect(page.getByRole("tabpanel")).toContainText("Posição atual");
  await tabs.getByRole("tab", { name: "Recebíveis" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Total a receber");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "A pagar" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel")).toContainText(
    "Nenhuma conta a pagar a esta pessoa.",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tabpanel")).toContainText("Consulta apenas");
  await tabs.getByRole("tab", { name: "Resumo" }).click();

  // Vínculos sob demanda, navegação para o registro de origem e retorno previsível.
  await page.getByRole("button", { name: "Mostrar vínculos" }).click();
  await page.getByRole("button", { name: "Abrir em Recebíveis" }).click();
  await expect(page).toHaveURL(/#\/receivables$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/people$/);
  await expect(
    page.getByRole("tablist", { name: "Seções da pessoa" }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Resumo" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // Fechar por Escape, reabrir.
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("tablist", { name: "Seções da pessoa" }),
  ).toHaveCount(0);
  await list.getByRole("button", { name: /Ana Exemplo/ }).click();
  await expect(
    page.getByRole("tablist", { name: "Seções da pessoa" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
}

/**
 * #92 (F1): transições de privacidade nunca preservam busca, pessoa aberta nem retorno de outro
 * modo: nome digitado some do campo ao ocultar a identificação e o Back não restaura contexto antigo.
 */
export async function exercisePeopleTransitions(page: Page) {
  await nav(page, "Pessoas").click();
  const list = page.getByRole("list", { name: "Lista de pessoas" });
  const search = page.getByRole("searchbox", { name: "Buscar nesta lista" });
  const tabs = page.getByRole("tablist", { name: "Seções da pessoa" });
  await search.fill("Ana Exemplo");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press("Alt+Shift+P"); // oculta identificação
  await expect(search).toHaveValue("");
  await expect(page.locator("main")).not.toContainText("Ana Exemplo");
  expect(await page.locator("main").innerHTML()).not.toContain("Ana Exemplo");
  await page.keyboard.press("Alt+Shift+P"); // volta a mostrar: nada é restaurado
  await expect(search).toHaveValue("");
  await expect(tabs).toHaveCount(0);

  // Retorno por Back em modo diferente não restaura pessoa nem busca.
  await search.fill("Ana");
  await list.getByRole("button", { name: /Ana Exemplo/ }).click();
  await page.getByRole("button", { name: "Mostrar vínculos" }).click();
  await page.getByRole("button", { name: "Abrir em Recebíveis" }).click();
  await expect(page).toHaveURL(/#\/receivables$/);
  await page.keyboard.press("Alt+Shift+P");
  await page.goBack();
  await expect(page).toHaveURL(/#\/people$/);
  await expect(tabs).toHaveCount(0);
  await expect(search).toHaveValue("");
  expect(await page.locator("main").innerHTML()).not.toContain("Ana Exemplo");
  await page.keyboard.press("Alt+Shift+P");
  await nav(page, "Início").click();
}

/** Com a privacidade atual aplicada, percorre a primeira pessoa e devolve o texto visível de `main`. */
export async function peoplePrivacyText(page: Page) {
  await page.goto("/#/people");
  const list = page.getByRole("list", { name: "Lista de pessoas" });
  await expect(list).toBeVisible();
  await list.getByRole("button").first().click();
  const tabs = page.getByRole("tablist", { name: "Seções da pessoa" });
  const out: string[] = [];
  for (const name of ["Resumo", "Recebíveis", "A pagar", "Histórico"]) {
    await tabs.getByRole("tab", { name }).click();
    out.push(await page.locator("main").innerHTML());
  }
  await page.keyboard.press("Escape");
  return out.join("\n");
}

/** Privacidade na Central (lista + 4 seções): `values`/`personal` indicam o que está oculto. */
export async function expectPeoplePrivacy(
  page: Page,
  hidden: { values: boolean; personal: boolean },
) {
  const html = await peoplePrivacyText(page);
  if (hidden.values) {
    expect(html).not.toMatch(AMOUNT_RE);
    expect(html).not.toContain("Você recebe");
    expect(html).not.toContain("Você paga");
  }
  if (hidden.personal) {
    expect(html).not.toMatch(PERSON_SENTINEL_RE);
    expect(html).not.toMatch(DESC_SENTINEL_RE);
  }
  await page.goto("/#/");
}

/** Mobile (390px): jornada completa, sem overflow horizontal em 320px, volta ao Início. */
export async function exercisePeopleMobile(page: Page) {
  await exercisePeople(page);
  await page.setViewportSize({ width: 320, height: 844 });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    ),
  ).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await nav(page, "Início").click();
}

export const goHome = (page: Page) => nav(page, "Início").click();
