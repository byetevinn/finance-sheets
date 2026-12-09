import { forbiddenStatus } from "./forbidden";
import type { AuthPort, SessionState, SourcePort } from "./ports";
import {
  nextBackoff,
  shouldAutoRefresh,
  type SessionDeps,
} from "./sync-policy";

/** What the refresher needs from the controller; keeps the stale-response guard in one place. */
export interface RefreshHost {
  state(): SessionState;
  auth(): AuthPort | null;
  epoch(): number;
  source(auth: AuthPort): SourcePort | null;
  publish(next: SessionState): void;
  failFrom(error: unknown): void;
  deps: SessionDeps;
}

/** In-flight deduplication, backoff and atomic in-memory replacement of the snapshot. */
export class Refresher {
  inflight: Promise<void> | null = null;
  private failures = 0;
  private backoffUntil = 0;
  private lastAttemptAt = -Infinity;

  constructor(private readonly host: RefreshHost) {}

  reset(): void {
    this.inflight = null;
    this.failures = 0;
    this.backoffUntil = 0;
    this.lastAttemptAt = -Infinity; // a new session never inherits the old one's pacing
  }

  run(reason: "manual" | "focus"): Promise<void> {
    const h = this.host;
    const s = h.state();
    const auth = h.auth();
    const source = auth && h.source(auth);
    if (s.mode !== "private" || s.phase !== "ready" || !auth || !source)
      return Promise.resolve();
    if (this.inflight) return this.inflight;
    if (auth.getState().status !== "authorized") return Promise.resolve();
    const now = h.deps.now();
    const online = h.deps.online();
    if (
      reason === "focus" &&
      !shouldAutoRefresh({
        now,
        lastSyncedAt: s.lastSyncedAt,
        lastAttemptAt: this.lastAttemptAt,
        backoffUntil: this.backoffUntil,
        visible: h.deps.visible(),
        online,
      })
    )
      return Promise.resolve();
    if (!online) {
      h.publish({ ...s, syncStatus: "error", syncError: "offline" });
      return Promise.resolve();
    }
    this.lastAttemptAt = now;
    const epoch = h.epoch();
    const stale = () => epoch !== h.epoch() || h.auth() !== auth;
    h.publish({ ...s, syncStatus: "syncing", syncError: null });
    const run: Promise<void> = source
      .getSnapshot()
      .then(
        (snapshot) => {
          if (stale()) return;
          if (snapshot.availability?.unavailable.length && h.state().snapshot) {
            this.backoffUntil = h.deps.now() + nextBackoff(++this.failures);
            h.publish({
              ...h.state(),
              syncStatus: "error",
              syncError: "unknown",
            });
            return;
          }
          this.failures = 0;
          this.backoffUntil = 0;
          h.publish({
            ...h.state(),
            snapshot,
            error: null,
            lastSyncedAt: h.deps.now(),
            syncStatus: "idle",
            syncError: null,
          });
        },
        (error) => {
          if (stale()) return;
          if (forbiddenStatus(error)) return h.failFrom(error);
          this.backoffUntil = h.deps.now() + nextBackoff(++this.failures);
          h.publish({
            ...h.state(),
            syncStatus: "error",
            syncError: "unknown",
          });
        },
      )
      .finally(() => {
        if (this.inflight === run) this.inflight = null;
      });
    this.inflight = run;
    return run;
  }
}
