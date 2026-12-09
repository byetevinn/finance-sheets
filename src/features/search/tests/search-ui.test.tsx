import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { FilterSelect } from "../../../shared/ui/FilterSelect";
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

describe("filtro pesquisável", () => {
  const options = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ value: `v${i}`, label: `Op ${i}` }));
  const render = (n: number) =>
    wrap(
      <FilterSelect
        label="Pessoa"
        value=""
        onChange={() => {}}
        options={options(n)}
        allLabel="Todas"
      />,
    );
  it("poucas opções: só o select; muitas: caixa de busca local", () => {
    expect(render(5)).not.toContain('type="search"');
    expect(render(12)).toContain('type="search"');
  });
  it("o rótulo visível nomeia o select, não a caixa de busca", () => {
    const html = render(12);
    const forId = /<label for="([^"]+)">Pessoa<\/label>/.exec(html)?.[1];
    expect(forId).toBeTruthy();
    expect(html).toContain(`<select id="${forId}"`);
    expect(html).toMatch(
      /<input[^>]*type="search"[^>]*aria-label="Filtrar opções"/,
    );
  });
});
