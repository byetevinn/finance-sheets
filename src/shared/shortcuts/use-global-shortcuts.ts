import { useEffect, useRef } from "react";
import { SHORTCUTS, matches, type ShortcutId } from "./registry";

export type GlobalHandlers = Partial<Record<ShortcutId, () => void>>;

/** Text fields, selects and contenteditable regions keep their own keys. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (target as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "submit", "reset", "range"].includes(
    type,
  );
}

/**
 * Dispatches the registry's global shortcuts to the given handlers. A shortcut without a handler is
 * not intercepted (the browser keeps the key). Ignored: IME composition, auto-repeat, events already
 * handled, and editable targets unless the shortcut opts in.
 */
export function useGlobalShortcuts(handlers: GlobalHandlers): void {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      for (const def of SHORTCUTS) {
        if (def.scope !== "global" || !matches(def.id, e)) continue;
        const run = ref.current[def.id];
        if (!run) return;
        if (e.repeat && !def.allowRepeat) {
          e.preventDefault();
          return;
        }
        if (!def.allowInEditable && isEditableTarget(e.target)) return;
        e.preventDefault();
        run();
        return;
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
