import { expect, type Page } from "@playwright/test";
import { canonicalSheetsResponse } from "./synthetic-sheets";
import { sheetSchemas } from "../../../src/data/sheets/schema";
import { assertPrivacyOnAffectedSurfaces } from "./isolation-privacy";
import { contractFor } from "../../../src/data/sheets/contract";

const SHEETS = "https://sheets.googleapis.com/**";

/** Mesma planilha sintética, com a dívida existente inválida e uma segunda dívida válida (30,00). */
function isolatedPayload(url: string) {
  const payload = canonicalSheetsResponse(url);
  if (!payload.valueRanges) return payload;
  const debts = contractFor("debts");
  const index = sheetSchemas.findIndex((s) => s.key === "debts");
  const rows = payload.valueRanges[index].values as unknown[][];
  const column = (p: string) =>
    debts.fields.find((f) => f.property === p)!.column;
  rows[1][column("originalCents")] = "texto-invalido";
  const second = [...rows[1]];
  second[0] = "d2";
  second[column("description")] = "Segunda dívida fictícia";
  second[column("originalCents")] = 30;
  second[column("receivedCents")] = 0;
  second[column("balanceCents")] = 30;
  second[column("scheduledCents")] = 0;
  second[column("undatedCents")] = 30;
  second[column("groupId")] = "";
  rows.push(second);
  return payload;
}

const answer =
  (build: (url: string) => unknown) =>
  (route: {
    request(): { url(): string };
    fulfill(o: {
      status: number;
      contentType: string;
      body: string;
    }): Promise<void>;
  }) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(build(route.request().url())),
    });

/**
 * #165–#167 contra o GIS/Sheets SINTÉTICOS (nunca Google real): registro inválido isolado,
 * listas e totais independentes, cópia bloqueada, central de saúde, correção + atualização e
 * Error Boundary com falha injetada no navegador. `pageerror` é observado pela fixture.
 */
export async function assertIsolationAndHealth(page: Page): Promise<void> {
  const logs: string[] = [];
  page.on("console", (m) => logs.push(m.text()));
  await page.route(SHEETS, answer(isolatedPayload));
  await page.getByRole("button", { name: "Atualizar dados" }).click();

  // Receber: só o registro válido; total desconhecido; cópia bloqueada com orientação.
  await page.goto("/#/receivables");
  const main = page.locator("main");
  await expect(main).toContainText("Dados parcialmente indisponíveis");
  await expect(main).toContainText("Segunda dívida fictícia");
  await expect(main).not.toContainText("Dívida fictícia R$");
  await expect(main).toContainText("Valor desconhecido");
  await page.getByRole("button", { name: "Visualização" }).click();
  await page.getByRole("combobox", { name: "Agrupar por" }).click();
  await page.getByRole("option", { name: "Pessoa", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Copiar resumo" }).first().click();
  await expect(
    page.getByRole("alert").filter({ hasText: "registros isolados" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Pagar é independente: lista e total preservados.
  await page.goto("/#/payables");
  await expect(main).toContainText("Conta fictícia");
  await expect(main).toContainText("R$ 20,00");

  // Pessoas (#129/#149): diálogo degradado abre sem erro, preserva lado a pagar e bloqueia cópia.
  await page.goto("/#/people");
  await page
    .getByRole("list", { name: "Lista de pessoas" })
    .getByRole("button", { name: /Pessoa fictícia 2/ })
    .click();
  await page.getByRole("button", { name: "Copiar para compartilhar" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Compartilhar com esta pessoa",
  });
  await expect(dialog).toBeVisible();
  await dialog.getByText("Todos em aberto", { exact: true }).click();
  await expect(dialog).toContainText("R$ 20,00");
  await expect(dialog).toContainText("Saldo líquido indeterminado");
  await expect(
    dialog.getByRole("button", { name: "Copiar texto" }),
  ).toHaveCount(0);
  await dialog.getByText("Histórico financeiro", { exact: true }).click();
  await expect(dialog).toContainText("Cópia bloqueada");
  await expect(
    dialog.getByRole("button", { name: "Copiar texto" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // Central de saúde em Configurações: parcial, local A1, impacto e ação.
  await page.goto("/#/settings");
  await page.getByRole("tab", { name: "Integração e dados" }).click();
  await page.locator("summary", { hasText: "Saúde da integração" }).click();
  await expect(
    page.getByText("Parcial", { exact: true }).first(),
  ).toBeVisible();
  const problem = page.getByText(/Dívidas · originalCents/);
  await problem.click();
  await expect(page.getByText(/H2/).first()).toBeVisible();
  await expect(
    page.getByText(/Revise a célula indicada/).first(),
  ).toBeVisible();
  expect(await page.locator("main").innerText()).not.toContain(
    "texto-invalido",
  );

  await assertPrivacyOnAffectedSurfaces(page); // #166 modos de privacidade
  await page.goto("/#/settings");
  await page.getByRole("tab", { name: "Integração e dados" }).click();
  await page.locator("summary", { hasText: "Saúde da integração" }).click();

  // Mobile first: a central cabe em 320 px (sem rolagem horizontal), em tema claro e escuro.
  for (const dark of [false, true]) {
    await page.evaluate(
      (d) => document.documentElement.classList.toggle("dark", d),
      dark,
    );
    await page.setViewportSize({ width: 320, height: 700 });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      ),
      `overflow 320px (dark=${dark})`,
    ).toBe(false);
  }
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  await page.setViewportSize({ width: 1280, height: 720 });

  // Correção na planilha + atualização pela própria central restaura o estado.
  await page.route(SHEETS, answer(canonicalSheetsResponse));
  await page
    .locator("#health")
    .getByRole("button", { name: "Atualizar agora" })
    .click();
  await expect(page.getByText("Nenhum problema encontrado")).toBeVisible();
  await expect(
    page.getByText("Saudável", { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/#/");
  await expect(main).toContainText("R$ 75,00");

  // Error Boundary: falha injetada de formatação isola áreas e a nova tentativa recupera.
  await page.evaluate(() => {
    const w = window as unknown as { __nf?: PropertyDescriptor };
    w.__nf = Object.getOwnPropertyDescriptor(
      Intl.NumberFormat.prototype,
      "format",
    );
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      configurable: true,
      get() {
        throw new Error("falha injetada");
      },
    });
  });
  await page.getByRole("combobox", { name: /Pessoa/ }).click();
  await page.getByRole("option").nth(1).click();
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await expect(retry.first()).toBeVisible();
  await expect(
    page.getByText("Esta área não pôde ser exibida").first(),
  ).toBeVisible();
  await expect(page.getByRole("navigation")).toBeVisible(); // o restante continua
  expect(await page.locator("body").innerText()).not.toContain(
    "falha injetada",
  );
  await page.evaluate(() => {
    const w = window as unknown as { __nf: PropertyDescriptor };
    Object.defineProperty(Intl.NumberFormat.prototype, "format", w.__nf);
  });
  expect(logs.join("\n"), "F04: console sem a mensagem do erro").not.toContain(
    "falha injetada",
  );
  while (await retry.count()) await retry.first().click();
  await expect(page.getByText("Esta área não pôde ser exibida")).toHaveCount(0);
}
