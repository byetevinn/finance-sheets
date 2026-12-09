import type { MessageKey } from "../i18n/messages";

/**
 * Single source of truth for keyboard shortcuts: the global hook, the local handlers (search, lists,
 * menus), aria-keyshortcuts and the shortcuts page all read this table. Only shortcuts that really have
 * a handler are listed; there is no user customization in this version.
 */
export type ShortcutCategory =
  "navigation" | "search" | "privacy" | "lists" | "menus";
export type ShortcutScope = "global" | "local";

export interface KeyCombo {
  /** Ctrl on Windows/Linux, Cmd on macOS (either is accepted, as before). */
  mod?: boolean;
  alt?: boolean;
  shift?: boolean;
  /** Layout-aware match on KeyboardEvent.key (case-insensitive). Used when `code` is absent. */
  key?: string;
  /** Physical-key match on KeyboardEvent.code (layout independent). */
  code?: string;
}

export interface ShortcutDef {
  id: ShortcutId;
  category: ShortcutCategory;
  scope: ShortcutScope;
  /** Alternatives: any of them triggers the action. */
  combos: KeyCombo[];
  name: MessageKey;
  description: MessageKey;
  /** Local shortcuts: where they apply. */
  context?: MessageKey;
  /** Global only: still fires while a text field has focus (Ctrl/Cmd combos). Default false. */
  allowInEditable?: boolean;
  /** Global only: auto-repeat is ignored unless true. */
  allowRepeat?: boolean;
}

export type ShortcutId =
  | "search.open"
  | "privacy.values"
  | "privacy.personal"
  | "search.move"
  | "search.choose"
  | "search.close"
  | "search.focus"
  | "list.open"
  | "list.move"
  | "list.choose"
  | "list.close"
  | "list.leave"
  | "menu.close";

const ARROWS: KeyCombo[] = [{ key: "ArrowUp" }, { key: "ArrowDown" }];

export const SHORTCUTS: readonly ShortcutDef[] = [
  {
    id: "search.open",
    category: "search",
    scope: "global",
    combos: [{ mod: true, key: "k" }],
    name: "shortcut.search.open",
    description: "shortcut.search.open.desc",
    allowInEditable: true,
  },
  {
    id: "privacy.values",
    category: "privacy",
    scope: "global",
    combos: [{ alt: true, shift: true, code: "KeyV" }],
    name: "shortcut.privacy.values",
    description: "shortcut.privacy.values.desc",
    allowInEditable: true,
  },
  {
    id: "privacy.personal",
    category: "privacy",
    scope: "global",
    combos: [{ alt: true, shift: true, code: "KeyP" }],
    name: "shortcut.privacy.personal",
    description: "shortcut.privacy.personal.desc",
    allowInEditable: true,
  },
  {
    id: "search.move",
    category: "search",
    scope: "local",
    combos: ARROWS,
    name: "shortcut.search.move",
    description: "shortcut.search.move.desc",
    context: "shortcut.ctx.search",
  },
  {
    id: "search.choose",
    category: "search",
    scope: "local",
    combos: [{ key: "Enter" }],
    name: "shortcut.search.choose",
    description: "shortcut.search.choose.desc",
    context: "shortcut.ctx.search",
  },
  {
    id: "search.close",
    category: "search",
    scope: "local",
    combos: [{ key: "Escape" }],
    name: "shortcut.search.close",
    description: "shortcut.search.close.desc",
    context: "shortcut.ctx.search",
  },
  {
    id: "search.focus",
    category: "search",
    scope: "local",
    combos: [{ key: "Tab" }],
    name: "shortcut.search.focus",
    description: "shortcut.search.focus.desc",
    context: "shortcut.ctx.search",
  },
  {
    id: "list.open",
    category: "lists",
    scope: "local",
    combos: ARROWS,
    name: "shortcut.list.open",
    description: "shortcut.list.open.desc",
    context: "shortcut.ctx.listTrigger",
  },
  {
    id: "list.move",
    category: "lists",
    scope: "local",
    combos: [
      ...ARROWS,
      { key: "Home" },
      { key: "End" },
      { key: "PageUp" },
      { key: "PageDown" },
    ],
    name: "shortcut.list.move",
    description: "shortcut.list.move.desc",
    context: "shortcut.ctx.list",
  },
  {
    id: "list.choose",
    category: "lists",
    scope: "local",
    combos: [{ key: "Enter" }],
    name: "shortcut.list.choose",
    description: "shortcut.list.choose.desc",
    context: "shortcut.ctx.list",
  },
  {
    id: "list.close",
    category: "lists",
    scope: "local",
    combos: [{ key: "Escape" }],
    name: "shortcut.list.close",
    description: "shortcut.list.close.desc",
    context: "shortcut.ctx.list",
  },
  {
    id: "list.leave",
    category: "lists",
    scope: "local",
    combos: [{ key: "Tab" }],
    name: "shortcut.list.leave",
    description: "shortcut.list.leave.desc",
    context: "shortcut.ctx.list",
  },
  {
    id: "menu.close",
    category: "menus",
    scope: "local",
    combos: [{ key: "Escape" }],
    name: "shortcut.menu.close",
    description: "shortcut.menu.close.desc",
    context: "shortcut.ctx.menu",
  },
];

export const CATEGORIES: readonly ShortcutCategory[] = [
  "navigation",
  "search",
  "privacy",
  "lists",
  "menus",
];

export function shortcut(id: ShortcutId): ShortcutDef {
  const def = SHORTCUTS.find((s) => s.id === id);
  if (!def) throw new Error(`Unknown shortcut ${id}`);
  return def;
}

type KeyLike = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
>;

function comboMatches(combo: KeyCombo, e: KeyLike): boolean {
  if (!!combo.mod !== (e.ctrlKey || e.metaKey)) return false;
  if (!!combo.alt !== e.altKey) return false;
  // Plain keys (Enter, arrows) ignore Shift so Shift+Tab-style variants keep working in lists.
  if (combo.shift !== undefined || combo.mod || combo.alt)
    if (!!combo.shift !== e.shiftKey) return false;
  if (combo.code) return e.code === combo.code;
  return !!combo.key && e.key.toLowerCase() === combo.key.toLowerCase();
}

/** True when the event is one of the shortcut's combos. */
export function matches(id: ShortcutId, e: KeyLike): boolean {
  return shortcut(id).combos.some((c) => comboMatches(c, e));
}

/** Value for aria-keyshortcuts (space-separated alternatives, "Control" spelled per ARIA). */
export function ariaKeyShortcuts(id: ShortcutId): string {
  return shortcut(id)
    .combos.flatMap((c) =>
      (c.mod ? ["Control", "Meta"] : [null]).map((mod) =>
        [
          mod,
          c.alt ? "Alt" : null,
          c.shift ? "Shift" : null,
          c.code ? c.code.replace(/^Key/, "") : (c.key ?? ""),
        ]
          .filter(Boolean)
          .join("+"),
      ),
    )
    .join(" ");
}
