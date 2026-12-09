import type { Page } from "@playwright/test";

/** Opens the header account menu (idempotent) and returns a click helper for its controls. */
export async function inAccountMenu(page: Page) {
  const trigger = page.getByRole("button", { name: /^Conta(?!s)/ });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
  return (name: string | RegExp, role: "button" | "switch" = "button") =>
    page
      .getByRole(role, { name, exact: typeof name === "string" })
      .filter({ visible: true });
}
