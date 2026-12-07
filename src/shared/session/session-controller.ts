import { demoSnapshot } from "./demo-snapshot";
import type { PublicConfigResult } from "./public-config";
import type {
  AuthPort,
  PrivateConfig,
  SessionServices,
  SessionState,
} from "./ports";

const IDLE: SessionState = {
  phase: "idle",
  mode: null,
  snapshot: null,
  error: null,
};

/** 401/403 status from an error object or from adapter messages like "Sheets request failed (403)". */
export function forbiddenStatus(error: unknown): 401 | 403 | null {
  const e = error as { status?: number; message?: string } | null;
  if (e?.status === 401 || e?.status === 403) return e.status;
  const m = /\b(401|403)\b/.exec(e?.message ?? "");
  return m ? (Number(m[1]) as 401 | 403) : null;
}

export const isForbidden = (error: unknown): boolean =>
  forbiddenStatus(error) !== null;

/**
 * Holds the only copy of private data, in memory. Never writes tokens, IDs or snapshots to storage.
 * Any failure, expiry or sign-out drops the snapshot before the state is published.
 */
export class SessionController {
  private state: SessionState = IDLE;
  private listeners = new Set<() => void>();
  private auth: AuthPort | null = null;
  private unsubscribeAuth: (() => void) | null = null;
  private config: PrivateConfig | null = null;
  private epoch = 0;

  private readonly published: PrivateConfig | null;

  /**
   * `publicConfig` comes from the build. When it is valid it is the only configuration the
   * session may use: runtime `configure()` can never override it, and sign-out/expiry/403 keep it
   * so the user can sign in again. Config holds public identifiers only, never tokens or data.
   */
  constructor(
    private readonly services: SessionServices | null,
    readonly publicConfig: PublicConfigResult = { status: "absent" },
  ) {
    this.published =
      publicConfig.status === "ok" ? { ...publicConfig.config } : null;
    this.config = this.published;
  }

  get hasPublishedConfig(): boolean {
    return this.published !== null;
  }

  get privateAvailable(): boolean {
    return this.services !== null;
  }

  getState = (): SessionState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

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

  get isConfigured(): boolean {
    return !!this.config?.clientId && !!this.config.spreadsheetId;
  }

  async connect(): Promise<void> {
    if (!this.services || !this.isConfigured || !this.config) {
      return this.fail("error", "config");
    }
    const epoch = ++this.epoch;
    this.dropAuth();
    const auth = this.services.createAuth(this.config.clientId);
    this.auth = auth;
    this.unsubscribeAuth = auth.subscribe(() => this.onAuthChange(auth));
    this.set({
      phase: "authorizing",
      mode: "private",
      snapshot: null,
      error: null,
    });
    try {
      await auth.authorize();
      if (epoch !== this.epoch) return;
      await this.load(epoch);
    } catch (error) {
      if (epoch === this.epoch) this.failFrom(error);
    }
  }

  async reload(): Promise<void> {
    if (!this.auth || this.state.mode !== "private") return;
    await this.load(++this.epoch).catch((error) => this.failFrom(error));
  }

  signOut(): void {
    this.epoch++;
    this.dropAuth();
    this.set({
      phase: this.state.mode === "private" ? "signed-out" : "idle",
      mode: null,
      snapshot: null,
      error: null,
    });
  }

  private async load(epoch: number): Promise<void> {
    if (!this.services || !this.auth || !this.config) return;
    this.set({
      phase: "loading",
      mode: "private",
      snapshot: null,
      error: null,
    });
    const auth = this.auth;
    const source = this.services.createSource({
      spreadsheetId: this.config.spreadsheetId,
      getAccessToken: () => auth.getAccessToken(),
    });
    const snapshot = await source.getSnapshot();
    if (epoch !== this.epoch || this.auth !== auth) return; // stale: signed out meanwhile
    this.set({ phase: "ready", mode: "private", snapshot, error: null });
  }

  private onAuthChange(auth: AuthPort): void {
    if (auth !== this.auth || this.state.mode !== "private") return;
    if (this.state.phase === "forbidden") return; // keep the clearer access-denied state
    const { status, error } = auth.getState();
    if (status === "expired" || status === "signed-out") {
      this.epoch++;
      this.set({
        phase: "signed-out",
        mode: "private",
        snapshot: null,
        error: null,
      });
    } else if (status === "error") {
      this.epoch++;
      this.set({
        phase: "error",
        mode: "private",
        snapshot: null,
        error: error ?? "auth",
      });
    }
  }

  private failFrom(error: unknown): void {
    const status = forbiddenStatus(error);
    this.fail(
      status ? "forbidden" : "error",
      error instanceof Error ? error.message : "unknown",
    );
    if (status) this.auth?.invalidate?.(status); // revoke the in-memory token too
  }

  private fail(phase: "error" | "forbidden", error: string): void {
    this.set({ phase, mode: "private", snapshot: null, error });
  }

  private dropAuth(): void {
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
    this.auth?.signOut();
    this.auth = null;
  }

  private reset(): void {
    this.epoch++;
    this.dropAuth();
    this.config = this.published;
    this.state = IDLE;
  }

  private set(next: SessionState): void {
    this.state = next;
    this.listeners.forEach((l) => l());
  }
}
