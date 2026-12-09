import { expect, test } from "@playwright/test";
import {
  AMOUNT_RE,
  DESC_SENTINEL_RE,
  PERSON_SENTINEL_RE,
  SYNTHETIC_CLIENT_ID,
  SYNTHETIC_SPREADSHEET_ID,
  canonicalSheetsResponse,
  fakeGisScript,
} from "./helpers/synthetic-sheets";
import { inAccountMenu } from "./helpers/account-menu";
import { assertSessionContinuity } from "./helpers/session-continuity";

test.describe("critical synthetic flows", () => {
  test("1. desktop demo navigation, hash routes, refresh, reconciliation, and i18n/theme toggles", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    await expect(
      page.getByText(/Demonstração com dados fictícios/),
    ).toBeVisible();
    await expect(page.getByText(/Avisos de consistência/)).toHaveCount(0);

    // Representative reconciliation assertions against synthetic demoSnapshot
    for (const expectedAmount of [
      "R$ 4.100,00",
      "R$ 850,00",
      "R$ 3.250,00",
      "R$ 500,00",
      "R$ 1.400,00",
      "R$ 2.200,00",
    ]) {
      await expect(page.locator("main")).toContainText(expectedAmount);
    }

    for (const [label, hash] of [
      ["Recebíveis", "#/receivables"],
      ["A pagar", "#/payables"],
      ["Eventos", "#/events"],
      ["Início", "#/"],
    ] as const) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: label })
        .click();
      await expect(page).toHaveURL(new RegExp(`${hash}$`));
    }
    // Settings has no navigation item: it opens from the account menu.
    await (await inAccountMenu(page))("Configurações").click();
    await expect(page).toHaveURL(/#\/settings$/);
    await page.getByRole("button", { name: "Atalhos de teclado" }).click();
    await expect(page).toHaveURL(/#\/shortcuts$/);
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
    await expect(page).toHaveURL(/#\/settings$/);
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Início" })
      .click();

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Ver demonstração" }),
    ).toBeVisible();

    const menu = await inAccountMenu(page);
    await menu("EN").click();
    await expect(page.getByRole("button", { name: "View demo" })).toBeVisible();
    await menu("PT-BR").click();

    await menu(/Escuro/).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await menu(/Claro/).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // Debt summary copy (#95/#116): strict default, person switch, no data from the previous person.
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Recebíveis" })
      .click();
    // Person filter lives in the toolbar "Filtros" panel (#90 refinement).
    const filtersButton = page.getByRole("button", { name: /^Filtros/ });
    const person = page
      .getByRole("dialog", { name: /^Filtros/ })
      .getByRole("combobox", { name: /Pessoa/ });
    // Long lists use the integrated searchable select: open it and pick the n-th option.
    const pick = async (index: number) => {
      if (!(await person.isVisible())) await filtersButton.click();
      await person.click();
      await page.getByRole("option").nth(index).click();
      // Close the panel so later dialog queries only see the copy dialog.
      await page.keyboard.press("Escape");
    };
    // The filter state can reset once while the route finishes mounting: retry until it sticks.
    await expect(async () => {
      await pick(1);
      await expect(
        page.getByRole("button", { name: "Copiar resumo" }),
      ).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.getByRole("button", { name: "Copiar resumo" }).click();
    const dialog = page.getByRole("dialog");
    // Default: fixed monthly shortcut, WhatsApp preview; switch to the original text to read it.
    await expect(dialog.getByText("Pendências do mês").first()).toBeVisible();
    await dialog.getByRole("button", { name: "Ver texto original" }).click();
    const preview = dialog.getByLabel("Prévia");
    await expect(preview).toHaveValue(
      /Total confirmado do período R\$\s500,00/,
    );
    expect(await preview.inputValue()).not.toContain("Total combinado");
    await dialog.getByText("Tudo em aberto", { exact: true }).click();
    await expect(preview).toHaveValue(
      /Total em aberto \(todos os saldos\) R\$\s2\.200,00/,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await pick(2);
    await expect(
      page.getByRole("list", { name: "Filtros ativos" }),
    ).toContainText("Bruno");
    await page.getByRole("button", { name: "Copiar resumo" }).click();
    await dialog.getByText("Tudo em aberto", { exact: true }).click();
    await dialog.getByRole("button", { name: "Ver texto original" }).click();
    const other = await dialog.getByLabel("Prévia").inputValue();
    expect(other).toContain("Bruno Teste");
    expect(other).not.toContain("Ana Exemplo");
    expect(other).not.toContain("2.200,00");
  });

  test("2. global privacy four modes: values/personal independent toggles, DOM/chart/storage sync across reload and second tab", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Ver demonstração" }).click();

    // Mode 1: values visible + identification visible
    await expect(page.locator("main")).toContainText(PERSON_SENTINEL_RE);
    await expect(page.locator("main")).toContainText(AMOUNT_RE);

    // Mode 2: hide values, keep personal identification
    await (await inAccountMenu(page))(/Ocultar valores/, "switch").click();
    for (const hash of ["/#/", "/#/receivables", "/#/payables", "/#/events"]) {
      await page.goto(hash);
      expect(await page.locator("main").innerText()).not.toMatch(AMOUNT_RE);
    }
    await page.goto("/#/");
    await expect(page.locator("main")).toContainText(PERSON_SENTINEL_RE);
    await expect(
      page.getByText(/Gráfico oculto para proteger os valores/),
    ).toBeVisible();

    // Mode 3: show values, hide personal details (pseudonyms/descriptions hidden)
    await (await inAccountMenu(page))(/Ocultar valores/, "switch").click();
    await (
      await inAccountMenu(page)
    )(/Ocultar identificação/i, "switch").click();
    for (const hash of ["/#/", "/#/receivables", "/#/payables", "/#/events"]) {
      await page.goto(hash);
      const html = await page.locator("main").innerHTML();
      expect(html).not.toMatch(PERSON_SENTINEL_RE);
      expect(html).not.toMatch(DESC_SENTINEL_RE);
    }
    await page.goto("/#/");
    await expect(page.locator("main")).toContainText("Pessoa 01");
    await expect(page.locator("main")).toContainText(AMOUNT_RE);

    // Mode 4: hide both values and personal details
    await (await inAccountMenu(page))(/Ocultar valores/, "switch").click();
    const hiddenAllHtml = await page.locator("main").innerHTML();
    expect(hiddenAllHtml).not.toMatch(AMOUNT_RE);
    expect(hiddenAllHtml).not.toMatch(PERSON_SENTINEL_RE);
    expect(hiddenAllHtml).not.toMatch(DESC_SENTINEL_RE);

    const storageSnapshot = await page.evaluate(() => ({ ...localStorage }));
    expect(storageSnapshot["fs.hideFinancialValues"]).toBe("1");
    expect(storageSnapshot["fs.hidePersonalDetails"]).toBe("1");
    for (const [key, value] of Object.entries(storageSnapshot)) {
      expect([
        "fs.hideFinancialValues",
        "fs.hidePersonalDetails",
        "fs.theme",
        "fs.locale",
      ]).toContain(key);
      expect(value).not.toMatch(AMOUNT_RE);
      expect(value).not.toMatch(PERSON_SENTINEL_RE);
    }

    await page.reload();
    await page.getByRole("button", { name: "Ver demonstração" }).click();
    expect(await page.locator("main").innerText()).not.toMatch(AMOUNT_RE);
    expect(await page.locator("main").innerHTML()).not.toMatch(
      PERSON_SENTINEL_RE,
    );

    const secondTab = await context.newPage();
    await secondTab.goto("/#/");
    await secondTab.getByRole("button", { name: "Ver demonstração" }).click();
    expect(await secondTab.locator("main").innerText()).not.toMatch(AMOUNT_RE);
    expect(await secondTab.locator("main").innerHTML()).not.toMatch(
      PERSON_SENTINEL_RE,
    );
    await secondTab.close();

    // Reveal both back
    await (await inAccountMenu(page))(/Ocultar valores/, "switch").click();
    await (
      await inAccountMenu(page)
    )(/Ocultar identificação/i, "switch").click();
    await expect(page.locator("main")).toContainText(AMOUNT_RE);
    await expect(page.locator("main")).toContainText(PERSON_SENTINEL_RE);
  });

  test("3. direct Google login with synthetic build config: no pre-click request, 403 denial, 200 canonical fixture, logout and relogin", async ({
    page,
  }) => {
    const sheetsRequests: string[] = [];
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
    await page.route(
      "https://openidconnect.googleapis.com/v1/userinfo",
      async (route) => {
        await route.fulfill({
          json: {
            sub: "synthetic-sub",
            email: "fixture@example.com",
            email_verified: true,
          },
        });
      },
    );
    await page.route("https://sheets.googleapis.com/**", async (route) => {
      sheetsRequests.push(route.request().url());
      callCount++;
      if (callCount === 1) {
        await route.fulfill({ status: 403, body: "" });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(canonicalSheetsResponse(route.request().url())),
        });
      }
    });

    await page.goto("/#/", { waitUntil: "networkidle" });
    await expect(
      page.locator('meta[http-equiv="Content-Security-Policy"]'),
    ).toHaveCount(1);
    expect(sheetsRequests).toHaveLength(0);

    // Direct login without form configuration
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await expect(
      page.getByText(/Sua conta Google não tem permissão para esta planilha/),
    ).toBeVisible();
    expect(sheetsRequests[0]).toContain(SYNTHETIC_SPREADSHEET_ID);

    // Second login from Settings succeeds with non-empty canonical fixture (Dívida fictícia R$ 75,00)
    await (await inAccountMenu(page))("Configurações").click();
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Início" })
      .click();
    await expect(page.locator("main")).toContainText("R$ 75,00");

    // Sign out clears data and token; relogin works without reconfiguring
    await (await inAccountMenu(page))("Sair e limpar dados").click();
    await expect(
      page.getByRole("button", { name: "Entrar com Google" }),
    ).toBeVisible();

    const stored = await page.evaluate(() =>
      JSON.stringify({ local: localStorage, session: sessionStorage }),
    );
    expect(stored).not.toContain("synthetic-token");
    expect(stored).not.toContain(SYNTHETIC_CLIENT_ID);
    expect(stored).not.toContain(SYNTHETIC_SPREADSHEET_ID);

    const remember = page.getByRole("checkbox", {
      name: /Entrar automaticamente neste dispositivo/,
    });
    await expect(remember).not.toBeChecked();
    await remember.focus();
    await page.keyboard.press("Space");
    await expect(remember).toBeChecked();
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Início" })
      .click();
    await expect(page.locator("main")).toContainText("R$ 75,00");

    await assertSessionContinuity(page);

    // Legacy block is migrated; a blocked popup offers an explicit retry without forgetting.
    await page.evaluate(() => {
      const key = "finance-sheets:account:v1";
      localStorage.setItem(
        key,
        JSON.stringify({
          v: 2,
          kind: "remember",
          sub: "synthetic-sub",
          label: "f•••@example.com",
          noAuto: true,
        }),
      );
      location.hash = "#/";
    });
    await page.addInitScript(() => {
      (window as unknown as { __gisMode: string }).__gisMode = "blocked";
    });
    await page.reload();
    await expect(page.getByText(/não conseguiu abrir o pop-up/)).toBeVisible();
    const migrated = await page.evaluate(() =>
      localStorage.getItem("finance-sheets:account:v1"),
    );
    expect(JSON.parse(migrated ?? "null").noAuto).toBeUndefined();
    await page.evaluate(() => {
      (window as unknown as { __gisMode: string }).__gisMode = "grant";
    });
    await page
      .getByRole("button", { name: "Tentar recuperação novamente" })
      .click();
    await expect(page.locator("main")).toContainText("R$ 75,00");
    await expect(page.getByText(/não conseguiu abrir o pop-up/)).toHaveCount(0);
  });

  test("4. mobile viewport touch/keyboard, active SW offline reload of shell without private data or cached Google APIs", async ({
    page,
    context,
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
    await page.route(
      "https://openidconnect.googleapis.com/v1/userinfo",
      async (route) => {
        await route.fulfill({
          json: {
            sub: "synthetic-sub",
            email: "fixture@example.com",
            email_verified: true,
          },
        });
      },
    );
    await page.route("https://sheets.googleapis.com/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(canonicalSheetsResponse(route.request().url())),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/", { waitUntil: "networkidle" });

    // Wait for SW active and controlling
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    // Authorized synthetic session before going offline
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await expect(page.locator("main")).toContainText("R$ 75,00");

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

    // Offline / no Google session: the (mock) recovery cannot obtain a token
    await page.addInitScript(() => {
      (window as unknown as { __gisMode: string }).__gisMode = "blocked";
    });
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).toBeVisible();
    expect(await page.locator("main").innerText()).not.toContain("R$ 75,00");
    await context.setOffline(false);

    const demoBtn = page.getByRole("button", { name: "Ver demonstração" });
    await expect(demoBtn).toBeVisible();
    await demoBtn.press("Enter");
    await expect(
      page.getByText(/Demonstração com dados fictícios/),
    ).toBeVisible();

    // Check mobile layout without horizontal overflow across 390px and 320px, bottom nav + Mais menu, month selector, and dark theme
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page.getByRole("combobox", { name: /Mês/ })).toBeVisible();
    const mobileMenu = await inAccountMenu(page);
    await expect(mobileMenu(/Escuro/)).toBeVisible();
    await mobileMenu(/Escuro/).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.keyboard.press("Escape");

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  });
});
