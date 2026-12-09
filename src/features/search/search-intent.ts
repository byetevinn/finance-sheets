import { useEffect } from "react";
import type { SearchTarget } from "./search-index";

/**
 * One-shot, in-memory hand-off from the search to the page it opens (pre-selects a filter or an
 * event). Never persisted and never part of the URL, so entity ids and queries stay out of history.
 */
let pending: SearchTarget | null = null;

export const setSearchIntent = (target: SearchTarget): void => {
  pending = target;
};

/** Reads (without clearing) the intent when it targets `section`; safe in lazy initializers. */
export function peekSearchIntent(
  section: SearchTarget["section"],
): SearchTarget | null {
  return pending && pending.section === section ? pending : null;
}

/** Clears the intent only when it targets `section` (or unconditionally without argument). */
export const clearSearchIntent = (section?: SearchTarget["section"]): void => {
  if (!section || pending?.section === section) pending = null;
};

/**
 * Page hook: clears the intent after its page mounted (the initial state already read it), so it
 * applies exactly once. It only clears an intent aimed at its own section: while navigating, the
 * previous page may remount first and must not discard the intent meant for the next one.
 */
export function useClearSearchIntent(section: SearchTarget["section"]): void {
  useEffect(() => {
    clearSearchIntent(section);
  }, [section]);
}
