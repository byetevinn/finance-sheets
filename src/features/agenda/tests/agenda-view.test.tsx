import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { AgendaView } from "../AgendaView";

const render = (
  locale: "pt-BR" | "en",
  Wrap: typeof VisibleValues = VisibleValues,
) =>
  renderToString(
    <LocaleContext.Provider value={locale}>
      <Wrap>
        <AgendaView snapshot={demoSnapshot} today="2026-12-09" />
      </Wrap>
    </LocaleContext.Provider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/&nbsp;|\s/g, " ");

describe("AgendaView", () => {
  it("PT-BR: agenda cronológica por padrão, controles de mês, visualização e filtros", () => {
    const html = render("pt-BR");
    for (const txt of [
      "dezembro de 2026",
      "Mês anterior",
      "Próximo mês",
      "Hoje",
      "Calendário",
      "quinta-feira, 10/12/2026",
      "Sem prazo",
      "data confirmada",
      "R$ 2.400,00",
      "R$ 850,00",
    ])
      expect(html).toContain(txt);
    expect(html).toContain('role="radiogroup"');
    // calendário só aparece quando alternado (mobile) ou em telas largas
    expect(html).not.toContain('aria-label="Calendário do mês"');
  });

  it("EN: datas ISO e rótulos em inglês", () => {
    const html = render("en");
    for (const txt of [
      "December 2026",
      "Previous month",
      "No deadline",
      "2026-12-10",
    ])
      expect(html).toContain(txt);
  });

  it("valores ocultos: nenhum valor monetário na agenda", () => {
    const html = render("pt-BR", HiddenValues as typeof VisibleValues);
    expect(html).not.toMatch(/R\$ ?\d/);
  });
});
