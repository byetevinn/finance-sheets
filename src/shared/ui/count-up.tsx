import { createContext, useContext, type ReactNode } from "react";
import { prefersReducedMotion } from "./motion";

/** Count-up duration: slightly longer than a fade, still discreet (UI range 120–250 ms + settle). */
export const COUNT_UP_MS = 320;

/** True inside a KPI card: only those values may count up (never list rows, never copy text). */
const CountUpScope = createContext(false);
export const useCountUpEnabled = () => useContext(CountUpScope);
export function CountUpProvider({ children }: { children: ReactNode }) {
  return <CountUpScope.Provider value={true}>{children}</CountUpScope.Provider>;
}

/** Integer centavos at progress t (0..1, ease-out); the last step is exactly `to`. */
export function countUpValue(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  const eased = 1 - (1 - Math.max(0, t)) ** 3;
  return from + Math.round((to - from) * eased);
}

/** Starts only for a real change between two proven numbers, never on mount, never when reduced. */
export function shouldCountUp(
  previous: number | null | undefined,
  next: number | null,
): previous is number {
  return (
    typeof previous === "number" &&
    typeof next === "number" &&
    Number.isSafeInteger(previous) &&
    Number.isSafeInteger(next) &&
    previous !== next &&
    !prefersReducedMotion() &&
    typeof requestAnimationFrame === "function"
  );
}

/**
 * Decorative, imperative overlay (no React render): the exact final text stays in `inner`, made
 * transparent so width never changes and assistive tech reads only the exact value; an absolutely
 * positioned aria-hidden sibling shows the intermediate formatted frames (paint only, no layout).
 * Returns a cancel function that removes every trace at once (hide, logout, unmount, new run).
 */
export function runCountUp(
  inner: HTMLElement,
  from: number,
  to: number,
  format: (cents: number) => string,
): () => void {
  const overlay = document.createElement("span");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText =
    "position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none";
  overlay.textContent = format(from);
  inner.style.color = "transparent";
  inner.parentElement?.appendChild(overlay);
  let frame = 0;
  const start = performance.now();
  const stop = () => {
    cancelAnimationFrame(frame);
    overlay.remove();
    inner.style.color = "";
  };
  const step = (now: number) => {
    const t = (now - start) / COUNT_UP_MS;
    if (t >= 1) return stop();
    overlay.textContent = format(countUpValue(from, to, t));
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return stop;
}
