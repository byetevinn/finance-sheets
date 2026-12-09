import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { SearchButton } from "../SearchButton";
import { SearchDialog } from "../SearchDialog";

const wrap = (node: React.ReactNode, locale: "pt-BR" | "en" = "pt-BR") =>
  renderToString(
    <LocaleContext.Provider value={locale}>{node}</LocaleContext.Provider>,
  );

describe("busca: interface", () => {
  it("botão com nome acessível, atalho declarado e ícone decorativo", () => {
    const html = wrap(<SearchButton onClick={() => {}} />);
    expect(html).toContain('aria-label="Buscar"');
    expect(html).toContain("aria-keyshortcuts");
    expect(wrap(<SearchButton onClick={() => {}} />, "en")).toContain(
      'aria-label="Search"',
    );
  });
  it("diálogo modal sem resultados nem sugestões antes de digitar", () => {
    const html = wrap(
      <SearchDialog
        snapshot={demoSnapshot}
        stale={false}
        onSelect={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('role="combobox"');
    expect(html).not.toContain('role="option"');
    expect(html).not.toContain("search.");
  });
  it("aviso de dados desatualizados fica visível na busca", () => {
    const html = wrap(
      <SearchDialog
        snapshot={demoSnapshot}
        stale
        onSelect={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain("podem estar desatualizados");
  });
});
