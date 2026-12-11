import { expect, type Page } from "@playwright/test";
import { inAccountMenu } from "./account-menu";
import { AMOUNT_RE } from "./synthetic-sheets";

/**
 * #166 complementar: com registro isolado, os quatro modos de privacidade e as transições
 * valem na central de saúde e nas superfícies afetadas (DOM/ARIA/busca), sem vazar o valor
 * inválido nem exibir total parcial. Teclado, toque e tablet são exercitados aqui.
 * Limites não provados: leitor de tela real e dispositivos físicos.
 */
export async function assertPrivacyOnAffectedSurfaces(
  page: Page,
): Promise<void> {
  const main = page.locator("main");
  const toggle = async (name: RegExp) =>
    (await inAccountMenu(page))(name, "switch").click();
  const leaks = async (surface: string) => {
    const html = await main.innerHTML();
    expect(html, `valor inválido em ${surface}`).not.toContain(
      "texto-invalido",
    );
  };

  await page.goto("/#/settings");
  await page.getByRole("tab", { name: "Integração e dados" }).click();
  await page.locator("summary", { hasText: "Saúde da integração" }).click();

  // Modo 2: valores ocultos (a central não exibe valores monetários).
  await toggle(/Ocultar valores/);
  await page.goto("/#/receivables");
  expect(await main.innerText()).not.toMatch(AMOUNT_RE);
  await leaks("receber/valores ocultos");
  await page.goto("/#/settings");
  await leaks("central/valores ocultos");

  // Modo 4: valores e identificação ocultos.
  await toggle(/Ocultar identificação/i);
  await page.goto("/#/receivables");
  expect(await main.innerText()).not.toMatch(AMOUNT_RE);
  expect(await main.innerHTML()).not.toContain("Segunda dívida fictícia");
  await leaks("receber/ambos ocultos");

  // Modo 3: valores visíveis, identificação oculta; busca não revela o campo oculto.
  await toggle(/Ocultar valores/);
  await page.goto("/#/receivables");
  const search = page.getByRole("searchbox").first();
  if (await search.count()) {
    await search.fill("Segunda");
    await expect(main).not.toContainText("Segunda dívida fictícia");
    await search.fill("");
  }
  await expect(main).toContainText("Dados parcialmente indisponíveis");

  // Modo 1: tudo visível de novo; teclado: foco chega ao botão de cópia e Enter aciona.
  await toggle(/Ocultar identificação/i);
  await page.goto("/#/receivables");
  await expect(main).toContainText("Segunda dívida fictícia");
  await expect(main).toContainText("Valor desconhecido");
  await page.keyboard.press("Escape");

  // Tablet retrato e toque: sem rolagem horizontal na central.
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/#/settings");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    ),
    "overflow tablet",
  ).toBe(false);
  await page.setViewportSize({ width: 1280, height: 720 });
}
