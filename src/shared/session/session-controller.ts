import {
  memoryAccountStore,
  type AccountRecord,
  type AccountStore,
} from "./account-preference";
import { demoSnapshot } from "./demo-snapshot";
import type { PrivateConfig, SessionServices } from "./ports";
import type { PublicConfigResult } from "./public-config";
import { Refresher } from "./session-refresh";
import { SessionConnect } from "./session-connect";
import type { SessionBench } from "./session-bench";
import { browserDeps, type SessionDeps } from "./sync-policy";

export { forbiddenStatus, isForbidden } from "./forbidden";
export type { ConnectOptions } from "./session-account";
export { RECOVERY_TIMEOUT_MS } from "./session-base";

/**
 * Holds the only copy of private data, in memory. Never writes tokens, ID tokens, UserInfo
 * responses or snapshots to storage; the only persisted item is the minimal account preference
 * (see account-preference.ts). Any failure, expiry or sign-out drops the snapshot before the state
 * is published.
 */
export class SessionController extends SessionConnect {
  private bootstrapped = false;
  private readonly published: PrivateConfig | null;
  private readonly refresher: Refresher;

  /** A valid build-time `publicConfig` is the only configuration; `configure()` never overrides it. */
  constructor(
    services: SessionServices | null,
    readonly publicConfig: PublicConfigResult = { status: "absent" },
    deps: Partial<SessionDeps> & {
      accounts?: AccountStore;
      bench?: SessionBench;
    } = {},
  ) {
    super(
      services,
      { ...browserDeps(), ...deps },
      deps.accounts ?? memoryAccountStore(),
      deps.bench ?? null,
    );
    this.published =
      publicConfig.status === "ok" ? { ...publicConfig.config } : null;
    this.config = this.published;
    this.refresher = new Refresher({
      state: () => this.state,
      auth: () => this.auth,
      epoch: () => this.epoch,
      source: (auth) => this.sourceFor(auth),
      publish: (next) => this.set(next),
      failFrom: (error) => this.failFrom(error),
      authLapsed: () => this.onAuthChange(),
      deps: this.deps,
    });
    this.accounts.subscribe((record) => this.onRemote(record));
  }

  get hasPublishedConfig(): boolean {
    return this.published !== null;
  }
  get privateAvailable(): boolean {
    return this.services !== null;
  }

  startDemo(): void {
    this.reset();
    this.set({
      phase: "ready",
      mode: "demo",
      snapshot: demoSnapshot,
      error: null,
    });
  }

  /** Runtime configuration, kept in memory only. Does not contact Google. */
  configure(config: PrivateConfig): void {
    if (this.published) return; // published configuration is never overridden
    this.reset();
    this.config = {
      clientId: config.clientId.trim(),
      spreadsheetId: config.spreadsheetId.trim(),
    };
  }

  /** Once per page load: one controlled recovery when a preference exists and there was no explicit sign-out. */
  bootstrap(): void {
    if (this.bootstrapped) return;
    this.bootstrapped = true;
    if (this.state.phase === "idle" && this.canRecover())
      void this.connect({ recover: true });
  }

  /** React committed the dashboard DOM; this does not claim a browser paint. */
  dashboardCommitted(): void {
    if (this.state.mode === "private" && this.state.phase === "ready")
      this.bench?.mark("dashboardCommitted");
  }

  /** Manual or focus refresh: deduplicated, atomic, in memory, never without a valid token. */
  refresh(reason: "manual" | "focus"): Promise<void> {
    return this.refresher.run(reason);
  }

  /** Explicit logout: revokes the in-memory token, drops data and blocks automatic re-entry (also in other tabs). */
  signOut(): void {
    const wasPrivate = this.state.mode === "private";
    this.cancelWork();
    this.dropAuth();
    if (wasPrivate) this.setPref({ v: 2, kind: "signedOut" });
    this.set({
      phase: wasPrivate ? "signed-out" : "idle",
      mode: null,
      snapshot: null,
      error: null,
    });
  }

  /** Drops data and the old preference, then opens the explicit account chooser (no hint). Old consent is not revoked. */
  switchAccount(remember = false): Promise<void> {
    this.cancelWork();
    this.dropAuth({ revoke: false });
    this.setPref({ v: 2, kind: "signedOut" }); // also signs out other tabs
    // Explicit replacement: supersedes an in-flight authorization/load (its late callbacks are epoch-guarded).
    return this.begin({ fresh: true, remember });
  }

  protected override onCancel(): void {
    this.refresher.reset();
  }

  protected onAuthChange(): void {
    const auth = this.auth;
    if (!auth || this.state.mode !== "private") return;
    if (this.state.phase === "forbidden") return; // keep the clearer access-denied state
    if (this.recovery === "trying") return; // connect() decides the fallback
    const { status, reason } = auth.getState();
    if (status === "expired" || status === "signed-out") {
      this.cancelWork();
      if (reason === "popup-blocked") this.notice = "popupBlocked";
      this.set({
        phase: "signed-out",
        mode: "private",
        snapshot: null,
        error: null,
      });
      // Expiry: one controlled recovery while the tab is visible; otherwise the user continues by gesture.
      if (status === "expired" && this.deps.visible() && this.canRecover())
        void this.connect({ recover: true });
    } else if (status === "error") {
      this.cancelWork();
      this.set({
        phase: "error",
        mode: "private",
        snapshot: null,
        error: reason === "scope-denied" ? "scope not granted" : "auth",
      });
    }
  }

  /** Another tab signed out or switched: protect this tab too. Nothing is transmitted between tabs. */
  private onRemote(record: AccountRecord | null): void {
    this.pref = record;
    const s = this.state;
    if (
      record?.kind === "signedOut" &&
      s.mode === "private" &&
      s.phase !== "signed-out"
    ) {
      this.cancelWork();
      this.dropAuth({ revoke: false });
      return this.set({
        phase: "signed-out",
        mode: null,
        snapshot: null,
        error: null,
      });
    }
    this.set(s);
  }

  private reset(): void {
    this.cancelWork();
    this.dropAuth();
    this.config = this.published;
    this.state = this.build({
      phase: "idle",
      mode: null,
      snapshot: null,
      error: null,
    });
  }
}
