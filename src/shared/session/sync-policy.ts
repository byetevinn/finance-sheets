/** Pure refresh policy (no timers, no polling). Coordinates with #80 without anticipating its resilience layer. */
export const FOCUS_MIN_INTERVAL_MS = 5 * 60_000;
/** Focus and visibilitychange usually fire together; the second one is ignored. */
export const ATTEMPT_DEBOUNCE_MS = 1_000;
const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 10 * 60_000;

export function nextBackoff(failures: number): number {
  return Math.min(
    BACKOFF_MAX_MS,
    BACKOFF_BASE_MS * 2 ** Math.max(0, failures - 1),
  );
}

export interface AutoRefreshInput {
  now: number;
  lastSyncedAt: number | null;
  lastAttemptAt: number;
  backoffUntil: number;
  visible: boolean;
  online: boolean;
}

/** Focus/visibility refresh: only when visible, online, ≥ 5 min after the last success, outside backoff. */
export function shouldAutoRefresh(i: AutoRefreshInput): boolean {
  if (!i.visible || !i.online || i.lastSyncedAt === null) return false;
  if (i.now - i.lastAttemptAt < ATTEMPT_DEBOUNCE_MS) return false;
  if (i.now < i.backoffUntil) return false;
  return i.now - i.lastSyncedAt >= FOCUS_MIN_INTERVAL_MS;
}

export interface SessionDeps {
  now(): number;
  online(): boolean;
  visible(): boolean;
}

export const browserDeps = (): SessionDeps => ({
  now: () => Date.now(),
  online: () => typeof navigator === "undefined" || navigator.onLine !== false,
  visible: () =>
    typeof document === "undefined" || document.visibilityState !== "hidden",
});
