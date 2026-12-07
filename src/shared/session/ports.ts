import type { SnapshotView } from "../lib/snapshot-view";

/** Mirrors createGoogleAuth in docs/contrato-mvp.md (src/auth/google-auth.ts, owned by engineering). */
export interface AuthState {
  status: "signed-out" | "authorizing" | "authorized" | "expired" | "error";
  error?: string;
}

export interface AuthPort {
  authorize(): Promise<void>;
  getAccessToken(): Promise<string>;
  signOut(): void;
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

/** `snapshot` is non-null only while phase === "ready". */
export interface SessionState {
  phase: SessionPhase;
  mode: "demo" | "private" | null;
  snapshot: SnapshotView | null;
  error: string | null;
}
