import { type AccountRecord, type AccountStore } from "./account-preference";
import { rememberOf } from "./session-account";
import type { AuthPort, SessionState } from "./ports";

/** One automatic recovery attempt may not hang the login screen longer than this. */
export const RECOVERY_TIMEOUT_MS = 15_000;

export type Core = Pick<SessionState, "phase" | "mode" | "snapshot" | "error"> &
  Partial<SessionState>;

/** State holder shared by the controller: observable state, preference and invalidation of pending work. */
export abstract class SessionBase {
  protected state: SessionState;
  protected listeners = new Set<() => void>();
  protected auth: AuthPort | null = null;
  protected unsubscribeAuth: (() => void) | null = null;
  protected epoch = 0;
  protected recovery: SessionState["recovery"] = "idle";
  protected recoveryTimer: ReturnType<typeof setTimeout> | undefined;
  protected pref: AccountRecord | null;

  constructor(protected readonly accounts: AccountStore) {
    this.pref = accounts.read();
    this.state = this.build({
      phase: "idle",
      mode: null,
      snapshot: null,
      error: null,
    });
  }

  getState = (): SessionState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Drops the stored preference only; the in-memory session and Google consent are untouched. */
  forgetAccount(): void {
    this.setPref(null);
    this.set(this.state);
  }

  protected setPref(record: AccountRecord | null): void {
    this.pref = record;
    if (record) this.accounts.write(record);
    else this.accounts.clear();
  }

  /** Invalidates every pending response, timer and refresh of the previous session. */
  protected cancelWork(): void {
    this.epoch++;
    clearTimeout(this.recoveryTimer);
    this.recovery = "idle";
    this.onCancel();
  }
  protected onCancel(): void {}
  protected endRecovery(): void {
    clearTimeout(this.recoveryTimer);
    this.recovery = "idle";
  }

  protected dropAuth(options?: { revoke?: boolean }): void {
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
    this.auth?.signOut(options);
    this.auth = null;
  }

  protected recoveryFailed(stopTrying: boolean): void {
    this.recovery = "failed";
    const saved = rememberOf(this.pref);
    // The browser blocks gestureless popups: do not poke it again on every reload.
    if (stopTrying && saved) this.setPref({ ...saved, noAuto: true });
    this.set({
      phase: "signed-out",
      mode: "private",
      snapshot: null,
      error: null,
    });
  }

  protected startRecoveryTimer(epoch: number): void {
    clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => {
      if (epoch !== this.epoch || this.recovery !== "trying") return;
      this.cancelWork();
      this.dropAuth({ revoke: false });
      this.recoveryFailed(false);
    }, RECOVERY_TIMEOUT_MS);
  }

  protected fail(phase: "error" | "forbidden", error: string): void {
    this.set({ phase, mode: "private", snapshot: null, error });
  }

  protected build(next: Core): SessionState {
    const saved = rememberOf(this.pref);
    return {
      lastSyncedAt: null,
      syncStatus: "idle",
      syncError: null,
      ...next,
      recovery: this.recovery,
      account: saved ? { hint: saved.hint ?? null } : null,
    };
  }

  protected set(next: Core): void {
    this.state = this.build(next);
    this.listeners.forEach((l) => l());
  }
}
