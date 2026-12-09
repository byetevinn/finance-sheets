import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../i18n/locale-context";
import { FilterSelect } from "../FilterSelect";
import {
  filterOptions,
  moveActive,
  SEARCHABLE_FROM,
} from "../searchable-select-logic";

const options = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    value: `v${i}`,
    label: `Opção ${i}`,
  }));
const render = (n: number) =>
  renderToString(
    <LocaleContext.Provider value="pt-BR">
      <FilterSelect
        label="Pessoa"
        value=""
        onChange={() => {}}
        options={options(n)}
        allLabel="Todas"
      />
    </LocaleContext.Provider>,
  );

describe("seletor de filtro pesquisável integrado (#88)", () => {
  it("poucas opções: select nativo alinhado; muitas: combobox sem input empilhado", () => {
    const few = render(SEARCHABLE_FROM);
    expect(few).toContain("<select");
    expect(few).not.toContain('type="search"');
    const many = render(SEARCHABLE_FROM + 1);
    expect(many).not.toContain("<select");
    expect(many).toContain('role="combobox"');
    expect(many).toContain('aria-expanded="false"');
    expect(many).not.toContain('type="search"'); // a busca só existe dentro da lista aberta
    expect(many).toMatch(/<label for="([^"]+)">Pessoa<\/label>/);
  });
  it("ambos usam a mesma largura e o mesmo estilo de controle", () => {
    for (const html of [render(3), render(20)]) {
      expect(html).toContain("fs-control");
      expect(html).toContain("sm:w-52");
    }
  });
  it("filtra sem acento nem caixa e navega pelo teclado com wrap", () => {
    const list = [
      { value: "a", label: "João" },
      { value: "b", label: "Maria" },
    ];
    expect(filterOptions(list, "joao").map((o) => o.value)).toEqual(["a"]);
    expect(filterOptions(list, "  ")).toHaveLength(2);
    expect(filterOptions(list, "zzz")).toEqual([]);
    expect(moveActive(0, 3, "ArrowUp")).toBe(2);
    expect(moveActive(2, 3, "ArrowDown")).toBe(0);
    expect(moveActive(1, 3, "End")).toBe(2);
    expect(moveActive(5, 3, "x")).toBe(2);
    expect(moveActive(0, 0, "ArrowDown")).toBe(0);
  });
});
