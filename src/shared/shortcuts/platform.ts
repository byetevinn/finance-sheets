import type { KeyCombo } from "./registry";

export type Platform = "mac" | "windows" | "linux" | "other";

/** Best-effort detection used only to pick key symbols; never to enable or disable a shortcut. */
export function detectPlatform(
  nav: Pick<Navigator, "platform" | "userAgent"> & {
    userAgentData?: { platform?: string };
  } = typeof navigator === "undefined"
    ? { platform: "", userAgent: "" }
    : navigator,
): Platform {
  const text =
    `${nav.userAgentData?.platform ?? ""} ${nav.platform} ${nav.userAgent}`.toLowerCase();
  if (/mac|iphone|ipad|ipod/.test(text)) return "mac";
  if (/win/.test(text)) return "windows";
  if (/linux|cros|x11/.test(text)) return "linux";
  return "other";
}

const KEY_LABEL: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  Escape: "Esc",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

/** Visible key tokens of one chord for a platform (⌘/⌥/⇧ on macOS). */
export function comboTokens(combo: KeyCombo, platform: Platform): string[] {
  const mac = platform === "mac";
  const key = combo.code
    ? combo.code.replace(/^Key/, "")
    : (KEY_LABEL[combo.key ?? ""] ?? (combo.key ?? "").toUpperCase());
  return [
    ...(combo.mod ? [mac ? "⌘" : "Ctrl"] : []),
    ...(combo.alt ? [mac ? "⌥" : "Alt"] : []),
    ...(combo.shift ? [mac ? "⇧" : "Shift"] : []),
    key,
  ];
}
