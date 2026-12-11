import { forbiddenStatus } from "./forbidden";
import type { SnapshotAvailability } from "../../domain/availability";
import type { AuthPort, SessionState, SourcePort } from "./ports";
import { acceptedSync, lostSheets, sanitizeAvailability } from "./sync-attempt";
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
  /** Re-evaluates the live authorization (expired/revoked) and drops data if it lapsed. */
  authLapsed(): void;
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
      h.publish({
        ...s,
        syncStatus: "error",
        syncError: "offline",
        attempt: { at: now, outcome: "offline", rejected: null },
      });
      return Promise.resolve();
    }
    this.lastAttemptAt = now;
    const epoch = h.epoch();
    // Late responses are dropped when the session changed OR authorization is no longer current.
    const superseded = () =>
      epoch !== h.epoch() || h.auth() !== auth || h.state().phase !== "ready";
    // Authorization checked again on resolution: a lapsed one drops data, never keeps them.
    const stale = () => {
      if (superseded()) return true;
      if (auth.getState().status === "authorized") return false;
      h.authLapsed();
      return true;
    };
    h.publish({ ...s, syncStatus: "syncing", syncError: null });
    const fail = (
      outcome: "rejected" | "failed",
      rejected: SnapshotAvailability | null = null,
    ) => {
      this.backoffUntil = h.deps.now() + nextBackoff(++this.failures);
      h.publish({
        ...h.state(),
        syncStatus: "error",
        syncError: outcome === "rejected" ? "rejected" : "unknown",
        attempt: { at: h.deps.now(), outcome, rejected },
      });
    };
    const run: Promise<void> = source
      .getSnapshot()
      .then(
        (snapshot) => {
          if (stale()) return;
          const current = h.state().snapshot;
          // A read that would make a sheet unavailable that was available is not coherent with
          // what is shown: keep the whole last authorized snapshot (labelled stale) and the
          // sanitized diagnostic of the rejected attempt. Record-level isolation is accepted.
          if (current && lostSheets(snapshot, current) > 0)
            return fail(
              "rejected",
              sanitizeAvailability(snapshot.availability),
            );
          this.failures = 0;
          this.backoffUntil = 0;
          h.publish({
            ...h.state(),
            snapshot,
            error: null,
            ...acceptedSync(snapshot, h.deps.now(), h.state().lastFullSyncAt),
            syncStatus: "idle",
            syncError: null,
          });
        },
        (error) => {
          if (stale()) return;
          if (forbiddenStatus(error)) return h.failFrom(error);
          fail("failed");
        },
      )
      .finally(() => {
        if (this.inflight === run) this.inflight = null;
      });
    this.inflight = run;
    return run;
  }
}
