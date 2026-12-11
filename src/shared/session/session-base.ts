import { type AccountRecord, type AccountStore } from "./account-preference";
import { maskEmail } from "./account-preference";
import type { SessionBench } from "./session-bench";
import { rememberOf } from "./session-account";
import type { AuthPort, SessionState } from "./ports";

/**
 * Budget of the automatic attempt: from its start (GIS load + authorization) to a usable token.
 * Identity (own 5 s bound) and the Sheets read are NOT part of it and are never cut by it.
 */
export const RECOVERY_TIMEOUT_MS = 5_000;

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
  protected notice: SessionState["notice"] = null;
  /** Verified e-mail of the current authorization; cleared with it (switch, sign-out, expiry, new connect). */
  protected verifiedEmail: string | null = null;

  constructor(
    protected readonly accounts: AccountStore,
    protected readonly bench: SessionBench | null = null,
  ) {
    this.pref = accounts.read();
    if (this.pref?.kind === "remember" && this.pref.noAuto) {
      const migrated = { ...this.pref };
      delete migrated.noAuto;
      this.pref = migrated;
      accounts.write(migrated);
    }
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
    this.notice = null;
    this.verifiedEmail = null;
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
    this.verifiedEmail = null;
  }

  protected recoveryFailed(popupBlocked: boolean): void {
    this.recovery = "failed";
    this.bench?.finish("fallback");
    if (popupBlocked) this.notice = "popupBlocked";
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
      lastFullSyncAt: null,
      attempt: null,
      syncStatus: "idle",
      syncError: null,
      ...next,
      recovery: this.recovery,
      notice: this.notice,
      // Only while data is shown for the live private session; never derived from the stored preference.
      identityEmail:
        next.phase === "ready" && next.mode === "private"
          ? this.verifiedEmail
          : null,
      account: saved
        ? {
            label:
              saved.label ??
              (saved.legacyHint ? maskEmail(saved.legacyHint) : null),
            verified: !!saved.sub,
          }
        : null,
    };
  }

  protected set(next: Core): void {
    this.state = this.build(next);
    this.listeners.forEach((l) => l());
  }
}
