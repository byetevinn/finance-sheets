import type { SnapshotAvailability } from "../../domain/availability";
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
  | "scope-denied"
  | "unavailable"
  | "unknown";

/** Minimal identity of the account that actually authorized the token (from OIDC UserInfo). */
export interface AccountIdentity {
  sub: string;
  email: string;
}

export interface AuthorizeOptions {
  /** GIS login_hint: a verified `sub` (preferred) or a legacy unverified e-mail. A preference, not proof. */
  hint?: string;
  /** GIS prompt: 'none' never shows UI; '' only the first time; 'select_account' always asks. */
  prompt?: "none" | "" | "select_account";
}

export interface AuthPort {
  authorize(options?: AuthorizeOptions): Promise<void>;
  getAccessToken(): Promise<string>;
  /** Verified identity of the CURRENT token; null when unavailable (partial consent, failure, timeout). */
  identity?(): Promise<AccountIdentity | null>;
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

/** Resultado da última tentativa de atualização, separado do dado apresentado (#167). */
export type SyncOutcome = "ok" | "partial" | "rejected" | "failed" | "offline";
export interface SyncAttempt {
  /** Instante da tentativa (epoch ms); nunca renova o horário da última leitura válida. */
  at: number;
  outcome: SyncOutcome;
  /**
   * Somente `rejected`: diagnóstico estrutural sanitizado da leitura descartada (sem dados,
   * valores ou IDs). Fica só em memória e nunca é tratado como dado apresentado.
   */
  rejected: SnapshotAvailability | null;
}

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
  /** Última leitura integral (sem abas indisponíveis nem registros isolados); não renova em parcial. */
  lastFullSyncAt: number | null;
  /** Última tentativa de atualização (qualquer resultado); null sem tentativa na sessão. */
  attempt: SyncAttempt | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  recovery: RecoveryState;
  /** Remembered account: `label` is the masked e-mail; `verified` false for a migrated legacy hint. */
  account: { label: string | null; verified: boolean } | null;
  /** Full e-mail of the VERIFIED identity of the live session: memory only, never stored or logged. */
  identityEmail: string | null;
  /** Non-blocking explanation shown with the sign-in panel or the data. */
  notice:
    | "identityUnavailable"
    | "identityRequired"
    | "accountMismatch"
    | "popupBlocked"
    | null;
}
