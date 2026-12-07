const READ_ONLY_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";

type AuthStatus =
  "signed-out" | "authorizing" | "authorized" | "expired" | "error";
export type AuthState = { status: AuthStatus; error?: string };
type TokenResponse = {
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
  let pendingReject: ((error: Error) => void) | undefined;
  const listeners = new Set<(state: AuthState) => void>();

  function update(next: AuthState) {
    state = next;
    for (const listener of listeners) listener({ ...state });
  }
  function clear(next: AuthState) {
    token = undefined;
    expiresAt = 0;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    update(next);
  }
  function cancelPending() {
    generation++;
    pendingReject?.(new Error("Authorization cancelled"));
    pendingReject = undefined;
  }
  function expire() {
    if (token && Date.now() >= expiresAt) clear({ status: "expired" });
  }
  function authorize(): Promise<void> {
    cancelPending();
    clear({ status: "authorizing" });
    const current = generation;
    return new Promise((resolve, reject) => {
      pendingReject = reject;
      const fail = (message: string) => {
        if (current !== generation) return;
        pendingReject = undefined;
        clear({ status: "error", error: message });
        reject(new Error(message));
      };
      try {
        if (!clientId || !window.google)
          throw new Error("Google Identity Services unavailable");
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: READ_ONLY_SCOPE,
          callback(response) {
            if (current !== generation) return;
            if (
              response.error ||
              !response.access_token ||
              !response.expires_in ||
              response.expires_in <= 0
            ) {
              fail(response.error || "Invalid token response");
              return;
            }
            pendingReject = undefined;
            token = response.access_token;
            expiresAt = Date.now() + response.expires_in * 1000;
            timer = setTimeout(expire, response.expires_in * 1000);
            update({ status: "authorized" });
            resolve();
          },
          error_callback(error) {
            fail(error.type || "Authorization failed");
          },
        });
        client.requestAccessToken();
      } catch (error) {
        fail(error instanceof Error ? error.message : "Authorization failed");
      }
    });
  }
  async function getAccessToken(): Promise<string> {
    expire();
    if (!token) throw new Error("No valid access token");
    return token;
  }
  function signOut() {
    const previous = token;
    cancelPending();
    clear({ status: "signed-out" });
    if (previous && window.google)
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
