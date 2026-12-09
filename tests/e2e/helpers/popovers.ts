import { expect, type Locator, type Page } from "@playwright/test";

const inViewport = async (page: Page, el: Locator) => {
  const box = await el.boundingBox();
  const vp = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
};

/** Escolhe a opção de um Select (listbox em portal) e confirma que o popup fechou. */
async function pickOption(page: Page, combo: Locator, index: number) {
  await combo.click();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  const search = listbox.getByRole("searchbox");
  if (await search.count()) await expect(search).toBeFocused();
  await listbox.getByRole("option").nth(index).click();
  await expect(listbox).toHaveCount(0);
}

/**
 * #155: o menu de período abre sem loop de atualização; fecha/reabre, presets, personalizado com
 * Selects aninhados, Escape, clique externo, resize e scroll (dismissal). Restaura "6 meses".
 */
export async function exercisePeriodMenu(page: Page) {
  const trigger = () => page.getByRole("button", { name: /^Período:/ });
  const dialog = page.getByRole("dialog", { name: "Período" });
  const radio = (name: string) => dialog.getByRole("radio", { name });

  await trigger().click();
  await expect(dialog).toBeVisible();
  await expect(radio("6 meses")).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger()).toBeFocused();

  await trigger().click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(dialog).toHaveCount(0);

  await trigger().click();
  for (const [preset, label] of [
    ["3 meses", /^Período: 3 meses/],
    ["12 meses", /^Período: 12 meses/],
    ["Tudo", /^Período: Tudo/],
  ] as const) {
    await radio(preset).click();
    await expect(radio(preset)).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: label })).toBeVisible();
  }
  await radio("Personalizado").click();
  const from = dialog.getByRole("combobox", { name: /De \(mês\)/ });
  const to = dialog.getByRole("combobox", { name: /Até \(mês\)/ });
  const fromBefore = await from.innerText();
  await pickOption(page, from, 1);
  await expect(from).not.toHaveText(fromBefore);
  await pickOption(page, to, 0);
  await expect(dialog).toBeVisible();
  await radio("6 meses").click();
  await expect(
    page.getByRole("button", { name: /^Período: 6 meses/ }),
  ).toBeVisible();

  // Geometria legítima muda (resize); posição continua dentro da viewport.
  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 760, height: 1200 });
  await expect(dialog).toBeVisible();
  await inViewport(page, dialog);
  await page.setViewportSize(original);

  // Gatilho sai da tela: callback atual descarta o popover; reabrir depois segue funcional.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(dialog).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await trigger().click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}

/** Ajuda (HelpTip), tooltip e painel de filtros com Select: abrir, interagir, Escape e foco. */
export async function exerciseHelpAndFilters(page: Page) {
  const nav = page.getByRole("navigation");
  const help = page
    .getByRole("button", { name: "Como este valor é calculado" })
    .first();
  await help.click();
  const noteId = await help.getAttribute("aria-controls");
  expect(noteId).toBeTruthy();
  const note = page.locator(`[id="${noteId}"]`);
  await expect(note).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(note).toHaveCount(0);
  await expect(help).toBeFocused();

  await nav.getByRole("button", { name: "Recebíveis" }).click();
  const filters = page.getByRole("button", { name: /^Filtros/ });
  await filters.click();
  const panel = page.getByRole("dialog").first();
  await expect(panel).toBeVisible();
  await pickOption(page, panel.getByRole("combobox").first(), 1);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(filters).toBeFocused();
  await nav.getByRole("button", { name: "Início" }).click();
}

/** Mobile 390 px: o menu de período cabe na viewport, aceita clique e teclado. */
export async function exercisePeriodMenuMobile(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Período" });
  await page.getByRole("button", { name: /^Período:/ }).click();
  await expect(dialog).toBeVisible();
  await inViewport(page, dialog);
  await dialog.getByRole("radio", { name: "Personalizado" }).click();
  await pickOption(
    page,
    dialog.getByRole("combobox", { name: /De \(mês\)/ }),
    0,
  );
  await dialog.getByRole("radio", { name: "6 meses" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}
