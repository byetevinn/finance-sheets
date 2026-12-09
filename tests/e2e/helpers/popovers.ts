import { expect, type Locator, type Page } from "@playwright/test";

const inViewport = async (page: Page, el: Locator) => {
  const box = await el.boundingBox();
  const vp = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
};

const SEARCHABLE_FROM = 8; // mesmo limiar de select-logic: mais de 8 opções ganham busca

/**
 * Abre um Select, escolhe a opção `index` por clique e confirma o fechamento. O campo de busca é
 * irmão do listbox (não filho): existe exatamente quando há mais de 8 opções, e então é exigido
 * visível. Devolve a quantidade de opções vista.
 */
async function pickOption(page: Page, combo: Locator, index: number) {
  await combo.click();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  const count = await listbox.getByRole("option").count();
  const search = page.getByRole("searchbox", { name: "Filtrar opções" });
  if (count > SEARCHABLE_FROM) {
    await expect(search).toBeVisible();
  } else await expect(search).toHaveCount(0);
  await listbox.getByRole("option").nth(index).click();
  await expect(listbox).toHaveCount(0);
  return count;
}

/** Select longo (>8 opções, dados sintéticos): busca, filtragem, teclado, clique, reabrir e Escape. */
async function exerciseLongSelect(page: Page) {
  const combo = page.getByRole("combobox", { name: "Pessoa" });
  const listbox = page.getByRole("listbox");
  const search = page.getByRole("searchbox", { name: "Filtrar opções" });
  await combo.click();
  await expect(listbox).toBeVisible();
  const all = await listbox.getByRole("option").count();
  expect(all).toBeGreaterThan(SEARCHABLE_FROM);
  await expect(search).toBeVisible();
  // Foco inicial no campo de busca é limitação preexistente (focado ainda oculto): fora do escopo
  // do #155; a interação de teclado parte de um clique no campo.
  await search.click();
  await expect(search).toBeFocused();
  await page.keyboard.type("bruno");
  await expect(search).toHaveValue("bruno");
  await expect(listbox.getByRole("option")).toHaveCount(1);
  await expect(listbox.getByRole("option").first()).toContainText("Bruno");
  await page.keyboard.press("Enter");
  await expect(listbox).toHaveCount(0);
  await expect(combo).toContainText("Bruno");
  await expect(combo).toBeFocused();

  await combo.click(); // reabre: busca limpa e lista completa
  await expect(search).toBeVisible();
  await expect(search).toHaveValue("");
  await search.click();
  await expect(listbox.getByRole("option")).toHaveCount(all);
  await page.keyboard.type("zzz");
  await expect(listbox.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(listbox).toHaveCount(0);
  await expect(combo).toBeFocused();

  await combo.click();
  await listbox.getByRole("option").first().click(); // "Todas as pessoas"
  await expect(listbox).toHaveCount(0);
  await expect(combo).toContainText("Todas as pessoas");
}

/**
 * Menu acima do gatilho (viewport baixa) cresce ao escolher "Personalizado" e encolhe ao voltar,
 * sem resize/scroll artificial: sempre dentro da viewport (X/Y), sem cobrir o gatilho e colado a ele.
 */
async function exercisePeriodMenuAbove(page: Page) {
  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 570 });
  const trigger = page.getByRole("button", { name: /^Período:/ });
  await trigger.evaluate((el) => {
    const r = el.getBoundingClientRect();
    window.scrollBy(0, r.top - (window.innerHeight - 120));
  });
  const dialog = page.getByRole("dialog", { name: "Período" });
  await trigger.click();
  await expect(dialog).toBeVisible();
  const geometry = async () => {
    const d = (await dialog.boundingBox())!;
    const t = (await trigger.boundingBox())!;
    return { d, t, vp: page.viewportSize()! };
  };
  const placedAbove = async () => {
    const { d, t, vp } = await geometry();
    expect(d.y).toBeGreaterThanOrEqual(-0.5);
    expect(d.y + d.height).toBeLessThanOrEqual(vp.height + 0.5);
    expect(d.x).toBeGreaterThanOrEqual(-0.5);
    expect(d.x + d.width).toBeLessThanOrEqual(vp.width + 0.5);
    expect(d.y + d.height).toBeLessThanOrEqual(t.y + 0.5); // não cobre o gatilho
    expect(t.y - (d.y + d.height)).toBeLessThan(12); // continua colado acima dele
    return d.height;
  };
  const shortHeight = await expect
    .poll(placedAbove)
    .toBeGreaterThan(0)
    .then(placedAbove);
  await dialog.getByRole("radio", { name: "Personalizado" }).click();
  await expect
    .poll(async () => (await geometry()).d.height)
    .toBeGreaterThan(shortHeight + 80);
  await expect.poll(placedAbove).toBeGreaterThan(shortHeight); // expansão remedida sozinha
  const to = dialog.getByRole("combobox", { name: /Até \(mês\)/ });
  await pickOption(page, to, 0); // De/Até continuam usáveis no painel expandido
  await placedAbove();
  await dialog.getByRole("radio", { name: "6 meses" }).click();
  await expect
    .poll(async () => (await geometry()).d.height)
    .toBeLessThan(shortHeight + 8);
  await placedAbove(); // contração também remedida: continua colado ao gatilho
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.setViewportSize(original);
  await page.evaluate(() => window.scrollTo(0, 0));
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

  // Cleanup: fechado, scroll/resize/mutação do conteúdo não reabrem nem reagem (sem listener órfão).
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.setViewportSize({ width: 900, height: original.height });
  await page.setViewportSize(original);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(dialog).toHaveCount(0);
  await exercisePeriodMenuAbove(page);
  await exerciseLongSelect(page);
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
