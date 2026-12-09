import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../i18n/locale-context";
import { Select } from "../Select";
import { SelectField } from "../SelectField";
import { Switch } from "../Switch";
import {
  filterOptions,
  moveActive,
  SEARCHABLE_FROM,
  visibleRows,
} from "../select-logic";

const options = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    value: `v${i}`,
    label: `Opção ${i}`,
  }));
const field = (n: number, extra = {}) =>
  renderToString(
    <LocaleContext.Provider value="pt-BR">
      <SelectField
        label="Pessoa"
        value=""
        onChange={() => {}}
        options={options(n)}
        allLabel="Todas"
        {...extra}
      />
    </LocaleContext.Provider>,
  );
const css = readFileSync(
  new URL("../../../styles/controls.css", import.meta.url),
  "utf8",
);

describe("Select compartilhado (#61)", () => {
  it("listas curtas e longas usam o mesmo componente personalizado, nunca select nativo", () => {
    for (const n of [3, SEARCHABLE_FROM, SEARCHABLE_FROM + 1, 40]) {
      const html = field(n);
      expect(html).not.toContain("<select");
      expect(html).toContain('role="combobox"');
      expect(html).toContain('aria-expanded="false"');
      expect(html).toContain("fs-select-trigger");
      expect(html).toMatch(/<label for="([^"]+)">Pessoa<\/label>/);
    }
  });
  it("sem all-label mostra a opção selecionada; vazio/desabilitado ficam explícitos", () => {
    const html = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <Select
          id="x"
          value="v1"
          onChange={() => {}}
          options={options(3)}
          disabled
        />
      </LocaleContext.Provider>,
    );
    expect(html).toContain("Opção 1");
    expect(html).toContain("disabled");
  });
  it("a busca só existe para listas longas (limite compartilhado)", () => {
    expect(options(SEARCHABLE_FROM).length > SEARCHABLE_FROM).toBe(false);
    expect(options(SEARCHABLE_FROM + 1).length > SEARCHABLE_FROM).toBe(true);
  });
  it("filtra sem acento/caixa, inclui 'todas' só sem consulta e navega com wrap/PageUp/Down", () => {
    const list = [
      { value: "a", label: "João" },
      { value: "b", label: "Maria" },
    ];
    expect(filterOptions(list, "joao").map((o) => o.value)).toEqual(["a"]);
    expect(visibleRows(list, "", "Todas").map((o) => o.value)).toEqual([
      "",
      "a",
      "b",
    ]);
    expect(visibleRows(list, "mar", "Todas").map((o) => o.value)).toEqual([
      "b",
    ]);
    expect(visibleRows(list, "zzz", "Todas")).toEqual([]);
    expect(moveActive(0, 3, "ArrowUp")).toBe(2);
    expect(moveActive(2, 3, "ArrowDown")).toBe(0);
    expect(moveActive(1, 3, "End")).toBe(2);
    expect(moveActive(0, 30, "PageDown")).toBe(8);
    expect(moveActive(3, 30, "PageUp")).toBe(0);
    expect(moveActive(5, 3, "x")).toBe(2);
    expect(moveActive(0, 0, "ArrowDown")).toBe(0);
  });
  it("estados de opção distintos no CSS: hover/ativo, selecionado e foco do campo de busca integrado", () => {
    expect(css).toMatch(/\.fs-option:hover[\s\S]*surface-2/);
    expect(css).toMatch(
      /\.fs-option\[aria-selected="true"\][\s\S]*primary-soft/,
    );
    expect(css).toMatch(
      /\.fs-search-row:has\(\.fs-bare:focus-visible\)[\s\S]*inset 0 0 0 2px/,
    );
    expect(css).toMatch(/\.fs-select-trigger:disabled/);
  });
});

describe("Switch (#61)", () => {
  const html = (checked: boolean) =>
    renderToString(
      <LocaleContext.Provider value="pt-BR">
        <Switch
          checked={checked}
          onChange={() => {}}
          label="Ocultar valores"
          shortcut="Alt+Shift+V"
        />
      </LocaleContext.Provider>,
    );
  it("rótulo fixo, estado por aria-checked e texto, atalho só em aria-keyshortcuts", () => {
    for (const on of [true, false]) {
      const h = html(on);
      expect(h).toContain('role="switch"');
      expect(h).toContain(`aria-checked="${on}"`);
      expect(h).toContain("Ocultar valores");
      expect(h).not.toContain("Mostrar valores");
      expect(h).toContain(on ? "Ativado" : "Desativado");
      expect(h).toContain('aria-keyshortcuts="Alt+Shift+V"');
      expect(h).not.toContain("<kbd");
    }
  });
});
