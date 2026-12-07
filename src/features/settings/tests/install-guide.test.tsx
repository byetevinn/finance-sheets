import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { InstallGuide } from "../InstallGuide";

describe("InstallGuide", () => {
  it("mostra orientação para Android, iOS e desktop e a limitação do iOS", () => {
    const html = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <InstallGuide />
      </LocaleContext.Provider>,
    );
    for (const t of [
      "Android",
      "iPhone/iPad",
      "Computador",
      "Outros navegadores no iOS não instalam",
      "somem ao sair",
    ])
      expect(html).toContain(t);
    expect(html).not.toContain("<button"); // sem evento de instalação não há botão
  });

  it("existe em inglês", () => {
    const html = renderToString(
      <LocaleContext.Provider value="en">
        <InstallGuide />
      </LocaleContext.Provider>,
    );
    expect(html).toContain("Install the app");
  });
});
