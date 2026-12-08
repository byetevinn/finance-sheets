import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../i18n/locale-context";
import { AppVersion } from "../../ui/AppVersion";
import { APP_IS_CANDIDATE, APP_VERSION } from "../app-version";

const pkg = JSON.parse(
  readFileSync(new URL("../../../../package.json", import.meta.url), "utf8"),
) as { version: string };

describe("indicador de versão", () => {
  it("usa a versão compilada de package.json (fonte única), sem marcar candidata por padrão", () => {
    expect(APP_VERSION).toBe(pkg.version);
    expect(APP_IS_CANDIDATE).toBe(false);
  });

  it.each([
    ["pt-BR", "Versão"],
    ["en", "Version"],
  ] as const)("exibe %s", (locale, label) => {
    const html = renderToString(
      <LocaleContext.Provider value={locale}>
        <AppVersion />
      </LocaleContext.Provider>,
    );
    expect(html).toContain(`${label} ${pkg.version}`);
    expect(html).not.toContain("candidat");
    expect(html).not.toContain("candidate");
  });
});
