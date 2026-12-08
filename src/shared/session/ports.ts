import type { SnapshotView } from "../lib/snapshot-view";

/** Mirrors createGoogleAuth in docs/contrato-mvp.md (src/auth/google-auth.ts, owned by engineering). */
export interface AuthState {
  status: "signed-out" | "authorizing" | "authorized" | "expired" | "error";
  error?: string;
  reason?: AuthFailure;
}

/** Why an authorization attempt did not yield a token (rejections carry the same `reason`). */
export type AuthFailure =
  | "cancelled"
  | "popup-blocked"
  | "interaction-required"
  | "denied"
  | "unavailable"
  | "unknown";

export interface AuthorizeOptions {
  /** Optional, unverified e-mail used as GIS login_hint. */
  hint?: string;
  /** GIS prompt: 'none' never shows UI; '' only the first time; 'select_account' always asks. */
  prompt?: "none" | "" | "select_account";
}

export interface AuthPort {
  authorize(options?: AuthorizeOptions): Promise<void>;
  getAccessToken(): Promise<string>;
  /** `revoke: false` drops the in-memory token without revoking the Google grant (account switch). */
  signOut(options?: { revoke?: boolean }): void;
  /** Drops the token after a 401/403 from the data API. */
  invalidate?(status: number): void;
  getState(): AuthState;
  subscribe(listener: (state: AuthState) => void): () => void;
}

/** Mirrors DataSource.getSnapshot() from src/data/data-source.ts. */
export interface SourcePort {
  getSnapshot(): Promise<SnapshotView>;
}

export interface SessionServices {
  /** Loads what authorization needs (the GIS script). Optional for tests. */
  prepare?(): Promise<void>;
  createAuth(clientId: string): AuthPort;
  createSource(options: {
    spreadsheetId: string;
    getAccessToken: () => Promise<string>;
  }): SourcePort;
}

export interface PrivateConfig {
  clientId: string;
  spreadsheetId: string;
}

export type SessionPhase =
  | "idle"
  | "authorizing"
  | "loading"
  | "ready"
  | "forbidden"
  | "signed-out"
  | "error";

export type RecoveryState = "idle" | "trying" | "failed";
export type SyncStatus = "idle" | "syncing" | "error";

/** `snapshot` is non-null only while phase === "ready". */
export interface SessionState {
  phase: SessionPhase;
  mode: "demo" | "private" | null;
  snapshot: SnapshotView | null;
  error: string | null;
  /** Last successful private load/refresh (epoch ms). Null when never synced or data was dropped. */
  lastSyncedAt: number | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  recovery: RecoveryState;
  /** Remembered-account preference; `hint` is the optional unverified e-mail. Null when none. */
  account: { hint: string | null } | null;
}
