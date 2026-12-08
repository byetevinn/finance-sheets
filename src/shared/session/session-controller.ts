import {
  memoryAccountStore,
  type AccountRecord,
  type AccountStore,
} from "./account-preference";
import { demoSnapshot } from "./demo-snapshot";
import { forbiddenStatus } from "./forbidden";
import type { AuthPort, PrivateConfig, SessionServices } from "./ports";
import type { PublicConfigResult } from "./public-config";
import {
  authorizeArgs,
  hintFor,
  isSoftFailure,
  preferenceAfterSuccess,
  reasonOf,
  rememberOf,
  type ConnectOptions,
} from "./session-account";
import { SessionBase } from "./session-base";
import { Refresher } from "./session-refresh";
import { browserDeps, type SessionDeps } from "./sync-policy";

export { forbiddenStatus, isForbidden } from "./forbidden";
export type { ConnectOptions } from "./session-account";

export { RECOVERY_TIMEOUT_MS } from "./session-base";

/**
 * Holds the only copy of private data, in memory. Never writes tokens, account IDs or snapshots to
 * storage; the only persisted item is the minimal account preference (see account-preference.ts).
 * Any failure, expiry or sign-out drops the snapshot before the state is published.
 */
export class SessionController extends SessionBase {
  private config: PrivateConfig | null = null;
  private bootstrapped = false;
  private readonly deps: SessionDeps;
  private readonly published: PrivateConfig | null;
  private readonly refresher: Refresher;

  /** A valid build-time `publicConfig` is the only configuration; `configure()` never overrides it. */
  constructor(
    private readonly services: SessionServices | null,
    readonly publicConfig: PublicConfigResult = { status: "absent" },
    deps: Partial<SessionDeps> & { accounts?: AccountStore } = {},
  ) {
    super(deps.accounts ?? memoryAccountStore());
    this.deps = { ...browserDeps(), ...deps };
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
  get isConfigured(): boolean {
    return !!this.config?.clientId && !!this.config.spreadsheetId;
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

  async connect(options: ConnectOptions = {}): Promise<void> {
    if (!this.services || !this.isConfigured || !this.config)
      return this.fail("error", "config");
    this.cancelWork();
    const epoch = this.epoch;
    this.dropAuth();
    const auth = this.services.createAuth(this.config.clientId);
    this.auth = auth;
    this.unsubscribeAuth = auth.subscribe(() => this.onAuthChange());
    this.recovery = options.recover ? "trying" : "idle";
    this.set({
      phase: "authorizing",
      mode: "private",
      snapshot: null,
      error: null,
    });
    if (options.recover) this.startRecoveryTimer(epoch);
    try {
      if (options.recover) await this.services.prepare?.();
      if (epoch !== this.epoch) return;
      await auth.authorize(authorizeArgs(options, this.pref));
      if (epoch !== this.epoch) return;
      await this.load(epoch);
      if (epoch === this.epoch) this.onConnected(options);
    } catch (error) {
      if (epoch === this.epoch) this.onConnectError(error, options);
    }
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
    if (wasPrivate) this.setPref({ v: 1, kind: "signedOut" });
    this.set({
      phase: wasPrivate ? "signed-out" : "idle",
      mode: null,
      snapshot: null,
      error: null,
    });
  }

  /** Drops data and the old preference, then opens the explicit account chooser (no hint). Old consent is not revoked. */
  switchAccount(): Promise<void> {
    this.cancelWork();
    this.dropAuth({ revoke: false });
    this.setPref({ v: 1, kind: "signedOut" }); // also signs out other tabs
    return this.connect({ fresh: true, remember: true });
  }

  protected override onCancel(): void {
    this.refresher.reset();
  }

  private sourceFor(auth: AuthPort) {
    if (!this.services || !this.config) return null;
    return this.services.createSource({
      spreadsheetId: this.config.spreadsheetId,
      getAccessToken: () => auth.getAccessToken(),
    });
  }

  private canRecover(): boolean {
    const saved = rememberOf(this.pref);
    return !!this.services && this.isConfigured && !!saved && !saved.noAuto;
  }

  private async load(epoch: number): Promise<void> {
    const auth = this.auth;
    if (!auth) return;
    this.set({
      phase: "loading",
      mode: "private",
      snapshot: null,
      error: null,
    });
    const source = this.sourceFor(auth);
    if (!source) throw new Error("config");
    const snapshot = await source.getSnapshot();
    if (epoch !== this.epoch || this.auth !== auth) return; // stale: signed out meanwhile
    this.endRecovery(); // recovered only now: valid token AND data read
    this.set({
      phase: "ready",
      mode: "private",
      snapshot,
      error: null,
      lastSyncedAt: this.deps.now(),
    });
  }

  /** Called only after a valid token AND a real read of the spreadsheet. */
  private onConnected(options: ConnectOptions): void {
    this.endRecovery();
    const next = preferenceAfterSuccess(
      options,
      this.pref,
      hintFor(options, this.pref),
    );
    if (next === "keep") return;
    this.setPref(next);
    this.set(this.state);
  }

  private onConnectError(error: unknown, options: ConnectOptions): void {
    clearTimeout(this.recoveryTimer);
    const reason = reasonOf(error);
    if (forbiddenStatus(error)) {
      this.recovery = "idle";
      this.setPref(null); // a rejected account is never kept as preferred
      return this.failFrom(error);
    }
    if (options.recover) return this.recoveryFailed(reason === "popup-blocked");
    this.recovery = "idle";
    if (isSoftFailure(reason)) {
      return this.set({
        phase: "signed-out",
        mode: "private",
        snapshot: null,
        error: null,
      });
    }
    this.failFrom(error);
  }

  private onAuthChange(): void {
    const auth = this.auth;
    if (!auth || this.state.mode !== "private") return;
    if (this.state.phase === "forbidden") return; // keep the clearer access-denied state
    if (this.recovery === "trying") return; // connect() decides the fallback
    const { status, error } = auth.getState();
    if (status === "expired" || status === "signed-out") {
      this.cancelWork();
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
        error: error ?? "auth",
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

  private failFrom(error: unknown): void {
    const status = forbiddenStatus(error);
    this.fail(
      status ? "forbidden" : "error",
      error instanceof Error ? error.message : "unknown",
    );
    if (status) this.auth?.invalidate?.(status); // revoke the in-memory token too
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
