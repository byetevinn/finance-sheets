import { normalizeText } from "../lib/normalize-text";
import { comboTokens, type Platform } from "./platform";
import type { KeyCombo, ShortcutDef } from "./registry";

const ALIAS: Record<string, string> = {
  control: "ctrl",
  command: "cmd",
  meta: "cmd",
  "⌘": "cmd",
  option: "alt",
  opt: "alt",
  "⌥": "alt",
  "⇧": "shift",
  escape: "esc",
  pageup: "pgup",
  pagedown: "pgdn",
  "↑": "up",
  "↓": "down",
  arrowup: "up",
  arrowdown: "down",
  return: "enter",
};

/** Splits a typed query or a chord into comparable tokens (ctrl+k, Cmd K, ⌘K...). */
export function keyTokens(text: string): string[] {
  return normalizeText(text)
    .split(/[\s+]+/)
    .flatMap((t) =>
      t
        .replace(/([⌘⌥⇧])/g, " $1 ")
        .trim()
        .split(/\s+/),
    )
    .filter(Boolean)
    .map((t) => ALIAS[t] ?? t);
}

function chordTokens(combo: KeyCombo): string[] {
  // Both platform spellings are searchable: "ctrl k" finds the same chord as "cmd k".
  const tokens = keyTokens(comboTokens(combo, "other").join(" "));
  return combo.mod ? [...tokens, "cmd"] : tokens;
}

export interface SearchableShortcut {
  def: ShortcutDef;
  /** Normalized text of name, description, category and context in the active locale. */
  text: string;
}

/** AND over the tokens: each one must be inside the text, or be one of the chord's keys. */
export function shortcutMatches(
  item: SearchableShortcut,
  query: string,
): boolean {
  const tokens = keyTokens(query);
  if (!tokens.length) return true;
  const chords = item.def.combos.map(chordTokens);
  return tokens.every(
    (token) =>
      item.text.includes(token) ||
      chords.some((chord) => chord.includes(ALIAS[token] ?? token)),
  );
}

/** Platform symbols for display. */
export function chordLabels(def: ShortcutDef, platform: Platform): string[][] {
  return def.combos.map((c) => comboTokens(c, platform));
}
