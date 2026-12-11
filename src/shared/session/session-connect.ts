import { acceptedSync } from "./sync-attempt";
import { forbiddenStatus } from "./forbidden";
import type {
  AccountIdentity,
  AuthPort,
  PrivateConfig,
  SessionServices,
} from "./ports";
import {
  authorizeArgs,
  identityConflict,
  isSoftFailure,
  preferenceAfterSuccess,
  reasonOf,
  rememberOf,
  type ConnectOptions,
} from "./session-account";
import { SessionBase } from "./session-base";
import type { SessionBench } from "./session-bench";
import type { AccountStore } from "./account-preference";
import type { SessionDeps } from "./sync-policy";

/**
 * Sign-in pipeline: authorization → verified identity → spreadsheet read → preference.
 * Authorization and identity are different things: access to the sheet never depends on identity,
 * but the account is only remembered (or trusted on recovery) when its identity was verified.
 */
export abstract class SessionConnect extends SessionBase {
  protected config: PrivateConfig | null = null;

  constructor(
    protected readonly services: SessionServices | null,
    protected readonly deps: SessionDeps,
    accounts: AccountStore,
    bench: SessionBench | null,
  ) {
    super(accounts, bench);
  }

  get isConfigured(): boolean {
    return !!this.config?.clientId && !!this.config.spreadsheetId;
  }

  protected abstract onAuthChange(): void;

  protected sourceFor(auth: AuthPort) {
    if (!this.services || !this.config) return null;
    return this.services.createSource({
      spreadsheetId: this.config.spreadsheetId,
      getAccessToken: () => auth.getAccessToken(),
    });
  }

  protected canRecover(): boolean {
    const saved = rememberOf(this.pref);
    return !!this.services && this.isConfigured && !!saved;
  }

  /** General entry point: an authorization already in flight is never duplicated. */
  connect(options: ConnectOptions = {}): Promise<void> {
    if (this.state.phase === "authorizing" || this.state.phase === "loading")
      return Promise.resolve();
    return this.begin(options);
  }

  /** Starts a new pipeline, invalidating any previous one (epoch). Callers that replace explicitly skip the dedup guard. */
  protected async begin(options: ConnectOptions): Promise<void> {
    if (!this.services || !this.isConfigured || !this.config)
      return this.fail("error", "config");
    this.cancelWork();
    const epoch = this.epoch;
    this.dropAuth();
    const saved = options.fresh ? null : rememberOf(this.pref);
    const auth = this.services.createAuth(this.config.clientId);
    this.auth = auth;
    this.unsubscribeAuth = auth.subscribe(() => this.onAuthChange());
    this.recovery = options.recover ? "trying" : "idle";
    this.bench?.start(options.recover ? "recover" : "gesture");
    this.set({
      phase: "authorizing",
      mode: "private",
      snapshot: null,
      error: null,
    });
    if (options.recover) this.startRecoveryTimer(epoch);
    try {
      if (options.recover) {
        await this.services.prepare?.();
        this.bench?.mark("gisReady");
      }
      if (epoch !== this.epoch) return;
      if (!options.recover) this.bench?.mark("gisReady"); // GIS is already ready when the gesture is enabled
      await auth.authorize(authorizeArgs(options, this.pref));
      if (epoch !== this.epoch) return;
      clearTimeout(this.recoveryTimer); // authorization budget spent; identity and Sheets have their own bounds
      this.bench?.mark("authorized");
      const identity = (await auth.identity?.()) ?? null;
      if (epoch !== this.epoch) return;
      this.bench?.mark("identity");
      if (identity && identityConflict(saved, identity))
        return this.accountMismatch(options);
      if (saved && (!identity || (!saved.sub && !saved.legacyHint))) {
        // Cannot prove it is the remembered account: do not show data, ask for a gesture.
        this.dropAuth({ revoke: false });
        this.notice = "identityRequired";
        return this.recoveryFailed(false);
      }
      await this.load(epoch);
      if (epoch === this.epoch) this.onConnected(options, identity);
    } catch (error) {
      if (epoch === this.epoch) this.onConnectError(error, options);
    }
  }

  protected async load(epoch: number): Promise<void> {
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
    this.bench?.mark("sheets");
    this.endRecovery(); // recovered only now: valid token, verified account AND data read
    this.set({
      phase: "ready",
      mode: "private",
      snapshot,
      error: null,
      ...acceptedSync(snapshot, this.deps.now(), null),
    });
  }

  /** The account that authorized is not the remembered one: no data, explicit choice required. */
  private accountMismatch(options: ConnectOptions): void {
    this.dropAuth({ revoke: false });
    this.recovery = options.recover ? "failed" : "idle";
    this.notice = "accountMismatch";
    this.bench?.finish("mismatch");
    this.set({
      phase: "signed-out",
      mode: "private",
      snapshot: null,
      error: null,
    });
  }

  /** Called only after a valid token AND a real read of the spreadsheet. */
  private onConnected(
    options: ConnectOptions,
    identity: AccountIdentity | null,
  ): void {
    this.endRecovery();
    this.verifiedEmail = identity?.email ?? null;
    this.bench?.mark("ready");
    this.bench?.finish("ready");
    const next = preferenceAfterSuccess(options, this.pref, identity);
    const warn = !identity && !options.recover;
    if (warn) this.notice = "identityUnavailable";
    if (next !== "keep") this.setPref(next);
    this.set(this.state);
  }

  private onConnectError(error: unknown, options: ConnectOptions): void {
    clearTimeout(this.recoveryTimer);
    const reason = reasonOf(error);
    if (forbiddenStatus(error)) {
      this.recovery = "idle";
      this.bench?.finish("error");
      return this.failFrom(error);
    }
    if (options.recover) return this.recoveryFailed(reason === "popup-blocked");
    this.recovery = "idle";
    this.bench?.finish("fallback");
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

  /** 401/403: clear data and token and never keep the rejected account as preferred. */
  protected failFrom(error: unknown): void {
    const status = forbiddenStatus(error);
    if (status && rememberOf(this.pref)) this.setPref(null);
    this.fail(
      status ? "forbidden" : "error",
      reasonOf(error) === "scope-denied" ? "scope not granted" : "unknown",
    );
    if (status) this.auth?.invalidate?.(status); // revoke the in-memory token too
  }
}
