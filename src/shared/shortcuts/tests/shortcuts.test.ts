import { describe, expect, it } from "vitest";
import { comboTokens } from "../platform";
import { ariaKeyShortcuts, matches, shortcut } from "../registry";
import { keyTokens, shortcutMatches } from "../search";

const event = (overrides: Partial<KeyboardEvent> = {}) => ({
  key: "v",
  code: "KeyV",
  ctrlKey: false,
  metaKey: false,
  altKey: true,
  shiftKey: true,
  ...overrides,
});

describe("registro de atalhos", () => {
  it("reconhece privacidade pela tecla física e rejeita modificadores extras", () => {
    expect(matches("privacy.values", event())).toBe(true);
    expect(matches("privacy.values", event({ ctrlKey: true }))).toBe(false);
    expect(shortcut("privacy.values").allowInEditable).toBe(true);
  });

  it("reconhece busca com Ctrl ou Command", () => {
    expect(ariaKeyShortcuts("search.open")).toBe("Control+k Meta+k");
    expect(
      matches(
        "search.open",
        event({ key: "k", altKey: false, shiftKey: false, ctrlKey: true }),
      ),
    ).toBe(true);
    expect(
      matches(
        "search.open",
        event({ key: "k", altKey: false, shiftKey: false, metaKey: true }),
      ),
    ).toBe(true);
    expect(comboTokens(shortcut("search.open").combos[0], "mac")).toEqual([
      "⌘",
      "K",
    ]);
  });

  it("normaliza símbolos e pesquisa combinações e texto sem acentos", () => {
    expect(keyTokens("⌘K")).toEqual(["cmd", "k"]);
    const item = { def: shortcut("search.open"), text: "busca pesquisa" };
    expect(shortcutMatches(item, "⌘K")).toBe(true);
    expect(shortcutMatches(item, "ctrl+k")).toBe(true);
    expect(shortcutMatches(item, "pesquísa")).toBe(true);
    expect(shortcutMatches(item, "alt k")).toBe(false);
  });
});
