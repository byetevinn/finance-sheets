import { fetchUserInfo, type VerifiedIdentity } from "./userinfo";

const READ_ONLY_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email";
/** Only the three approved scopes (no `profile`). Identity scopes are optional for access. */
const SCOPES = `${READ_ONLY_SCOPE} openid ${EMAIL_SCOPE}`;

/** Granular consent: the user may untick scopes, so what was GRANTED is read from the response. */
export function parseScopes(scope: string | undefined): {
  sheets: boolean;
  identity: boolean;
} {
  const set = new Set((scope ?? "").split(/\s+/).filter(Boolean));
  return {
    sheets: set.has(READ_ONLY_SCOPE),
    identity: set.has("openid") && (set.has(EMAIL_SCOPE) || set.has("email")),
  };
}

type AuthStatus =
  "signed-out" | "authorizing" | "authorized" | "expired" | "error";
type AuthFailure =
  | "cancelled"
  | "popup-blocked"
  | "interaction-required"
  | "denied"
  | "scope-denied"
  | "unavailable"
  | "unknown";
export type AuthState = {
  status: AuthStatus;
  error?: string;
  reason?: AuthFailure;
};
export type AuthorizeOptions = {
  hint?: string;
  prompt?: "none" | "" | "select_account";
};
/** Rejection of authorize(); `reason` lets callers fall back without parsing messages. */
export class AuthorizationError extends Error {
  constructor(
    message: string,
    readonly reason: AuthFailure,
  ) {
    super(message);
  }
}
const INTERACTION = new Set([
  "interaction_required",
  "login_required",
  "consent_required",
  "user_logged_out",
]);
function reasonFromResponse(error: string | undefined): AuthFailure {
  if (error && INTERACTION.has(error)) return "interaction-required";
  return error === "access_denied" ? "denied" : "unknown";
}
function reasonFromCallback(type: string | undefined): AuthFailure {
  if (type === "popup_closed") return "cancelled";
  return type === "popup_failed_to_open" ? "popup-blocked" : "unknown";
}
type TokenResponse = {
  scope?: string;
  access_token?: string;
  expires_in?: number;
  error?: string;
};
type TokenClient = { requestAccessToken(): void };
type GoogleIdentity = {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback: (error: { type?: string }) => void;
        login_hint?: string;
        prompt?: string;
      }): TokenClient;
      revoke(token: string, callback: () => void): void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

export function createGoogleAuth(clientId: string) {
  let state: AuthState = { status: "signed-out" };
  let token: string | undefined;
  let expiresAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let identityGranted = false;
  let abort: AbortController | undefined;
  let pendingReject: ((error: Error) => void) | undefined;
  const listeners = new Set<(state: AuthState) => void>();

  function update(next: AuthState) {
    state = next;
    for (const listener of listeners) listener({ ...state });
  }
  function clear(next: AuthState) {
    token = undefined;
    identityGranted = false;
    expiresAt = 0;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    update(next);
  }
  function cancelPending() {
    generation++;
    abort?.abort();
    abort = undefined;
    pendingReject?.(new Error("Authorization cancelled"));
    pendingReject = undefined;
  }
  function expire() {
    if (token && Date.now() >= expiresAt) clear({ status: "expired" });
  }
  function authorize(options: AuthorizeOptions = {}): Promise<void> {
    cancelPending();
    clear({ status: "authorizing" });
    const current = generation;
    return new Promise((resolve, reject) => {
      pendingReject = reject;
      const fail = (message: string, reason: AuthFailure = "unknown") => {
        if (current !== generation) return;
        pendingReject = undefined;
        // Cancelled / needs-interaction are not errors: the user simply is not signed in.
        const soft =
          reason === "cancelled" ||
          reason === "popup-blocked" ||
          reason === "interaction-required";
        clear(
          soft
            ? { status: "signed-out", reason }
            : { status: "error", error: message, reason },
        );
        reject(new AuthorizationError(message, reason));
      };
      try {
        if (!clientId || !window.google)
          throw new AuthorizationError(
            "Google Identity Services unavailable",
            "unavailable",
          );
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: SCOPES,
          ...(options.hint ? { login_hint: options.hint } : {}),
          ...(options.prompt !== undefined ? { prompt: options.prompt } : {}),
          callback(response) {
            if (current !== generation) return;
            if (
              response.error ||
              !response.access_token ||
              !response.expires_in ||
              response.expires_in <= 0
            ) {
              fail(
                response.error || "Invalid token response",
                reasonFromResponse(response.error),
              );
              return;
            }
            const granted = parseScopes(response.scope);
            if (!granted.sheets) {
              fail("Spreadsheet scope not granted", "scope-denied");
              return;
            }
            pendingReject = undefined;
            identityGranted = granted.identity;
            token = response.access_token;
            expiresAt = Date.now() + response.expires_in * 1000;
            timer = setTimeout(expire, response.expires_in * 1000);
            update({ status: "authorized" });
            resolve();
          },
          error_callback(error) {
            fail(
              error.type || "Authorization failed",
              reasonFromCallback(error.type),
            );
          },
        });
        client.requestAccessToken();
      } catch (error) {
        fail(
          error instanceof Error ? error.message : "Authorization failed",
          error instanceof AuthorizationError ? error.reason : "unknown",
        );
      }
    });
  }
  async function getAccessToken(): Promise<string> {
    expire();
    if (!token) throw new Error("No valid access token");
    return token;
  }
  /** Identity of the account behind the CURRENT token (same bearer as Sheets); null if unavailable. */
  async function identity(): Promise<VerifiedIdentity | null> {
    expire();
    if (!token || !identityGranted) return null;
    const current = generation;
    abort = new AbortController();
    const result = await fetchUserInfo(token, { signal: abort.signal });
    return current === generation ? result : null;
  }
  function signOut(options: { revoke?: boolean } = {}) {
    const previous = token;
    cancelPending();
    clear({ status: "signed-out" });
    if (options.revoke !== false && previous && window.google)
      window.google.accounts.oauth2.revoke(previous, () => {});
  }
  function invalidate(status: number) {
    if (status === 401 || status === 403) {
      cancelPending();
      clear({ status: "error", error: `Access denied (${status})` });
    }
  }
  return {
    authorize,
    getAccessToken,
    identity,
    signOut,
    invalidate,
    getState() {
      expire();
      return { ...state };
    },
    subscribe(listener: (state: AuthState) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
