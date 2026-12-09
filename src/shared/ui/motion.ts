import {
  useLayoutEffect,
  useRef,
  type RefObject,
  type SyntheticEvent,
} from "react";

/** One short duration for every discreet transition (UI range 120–250 ms). */
export const MOTION_MS = 160;

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Plays a short opacity/translate fade on an element whose content just changed. Only compositor
 * properties are animated (no layout, no width change) and the new content is already in the DOM
 * with its exact final value: nothing intermediate is ever shown. No-op for reduced motion.
 */
export function playChange(el: HTMLElement | null): void {
  if (!el || typeof el.animate !== "function" || prefersReducedMotion()) return;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [
      { opacity: 0.5, transform: "translateY(3px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: MOTION_MS, easing: "ease-out" },
  );
}

export function cancelMotion(el: HTMLElement | null): void {
  el?.getAnimations?.().forEach((a) => a.cancel());
}

/**
 * Animates `ref` only when `key` changes after the first render (never on mount or on a re-render
 * with the same key). Pass `null` to suppress and cancel (e.g. while values are hidden).
 */
export function useChangeAnimation<T extends HTMLElement>(
  key: string | null,
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const previous = useRef<string | null | undefined>(undefined);
  useLayoutEffect(() => {
    if (key === null) cancelMotion(ref.current);
    else if (previous.current !== undefined && previous.current !== key)
      playChange(ref.current);
    previous.current = key;
  }, [key]);
  return ref;
}

/**
 * Same, driven by the rendered text of the element (KPI values are rendered nodes): the fade plays
 * when the displayed text changes after mount. `suppress` cancels any running animation, so hiding
 * values removes the previous frame at once and masked text is never animated.
 */
export function useTextChangeAnimation<T extends HTMLElement>(
  suppress: boolean,
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const text = el?.textContent ?? null;
    if (suppress) cancelMotion(el);
    else if (previous.current !== null && text !== previous.current)
      playChange(el);
    previous.current = suppress ? null : text;
  });
  return ref;
}

/** `<details onToggle>`: fades the revealed content in (opacity/translate only; height never animates). */
export function revealOnOpen(e: SyntheticEvent<HTMLDetailsElement>): void {
  const d = e.currentTarget;
  if (d.open) playChange(d.lastElementChild as HTMLElement | null);
}

/** Selection feedback for toggles (`aria-pressed` false→true, `aria-current` set): a brief scale+fade. */
export function playSelected(el: HTMLElement): void {
  if (typeof el.animate !== "function" || prefersReducedMotion()) return;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [
      { opacity: 0.6, transform: "scale(0.94)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: MOTION_MS, easing: "ease-out" },
  );
}

/** Watches only attribute flips (never mount), so first render and rerenders stay still. */
export function watchSelection(root: HTMLElement = document.body): () => void {
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target as HTMLElement;
      const now = el.getAttribute(r.attributeName ?? "");
      const became =
        r.attributeName === "aria-pressed"
          ? r.oldValue === "false" && now === "true"
          : r.oldValue === null && now !== null && now !== "false";
      if (became) playSelected(el);
    }
  });
  mo.observe(root, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["aria-pressed"],
  });
  return () => mo.disconnect();
}
