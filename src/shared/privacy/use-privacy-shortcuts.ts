import { useEffect } from "react";
import { usePersonalPrivacy, usePrivacy } from "./privacy-context";

/**
 * Documented, keyboard-accessible privacy shortcuts (never Ctrl/Cmd+K): Alt+Shift+V toggles financial
 * values and Alt+Shift+P toggles personal identification. They only flip the existing preferences.
 */
export const PRIVACY_SHORTCUTS = {
  values: "Alt+Shift+V",
  personal: "Alt+Shift+P",
} as const;

export function usePrivacyShortcuts(): void {
  const values = usePrivacy();
  const personal = usePersonalPrivacy();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "KeyV") values.toggle();
      else if (e.code === "KeyP") personal.toggle();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [values.toggle, personal.toggle]);
}
