import { expect, test as base } from "@playwright/test";

/**
 * `test` das jornadas críticas: toda exceção não tratada da página (`pageerror`, ex.: erro React #185)
 * reprova o teste ao final. Sem retry, catch global nem timeout inflado: o erro é só observado.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "exceções não tratadas na página").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
