import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { EventsView } from "../EventsView";

const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const html = (locale: "pt-BR" | "en" = "pt-BR") =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale}>
        <EventsView snapshot={demoSnapshot} />
      </LocaleContext.Provider>,
    ),
  );

describe("EventsView", () => {
  const h = html();

  it("mostra evento, status, datas, roteiro e 12 participantes", () => {
    expect(h).toContain("Viagem fictícia de verão");
    expect(h).toContain("Em revisão");
    expect(h).toContain("Participantes (12)");
    expect(h).toContain("Dia 1: chegada");
    expect(h).toContain("Casal Teste");
  });

  it("separa sugestões provisórias de acertos definitivos", () => {
    expect(h).toContain("Acertos sugeridos");
    expect(h).toContain("Provisório");
    expect(h).toContain("Não são dívidas nem contas a pagar aprovadas");
    expect(h).toContain("Acertos definitivos e parciais");
  });

  it("mostra estorno, parcelas, categorias e filtro todos/meus", () => {
    expect(h).toContain("estorno");
    expect(h).toContain("3×");
    expect(h).toContain("Por categoria");
    expect(h).toContain('aria-pressed="true"');
    expect(h).toContain("Meus");
  });

  it("é somente leitura e funciona em inglês", () => {
    expect(h).not.toContain("<form");
    expect(html("en")).toContain("Suggested settlements");
  });
});
