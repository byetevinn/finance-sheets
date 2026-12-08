/** OIDC UserInfo endpoint, from Google's discovery document (accounts.google.com/.well-known/openid-configuration). */
export const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
export const IDENTITY_TIMEOUT_MS = 5_000;

/** Minimal, verified identity of the account that actually authorized the token. Never persisted whole. */
export interface VerifiedIdentity {
  sub: string;
  email: string;
}

const SUB = /^[\w.-]{1,128}$/;
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,}$/;

/** Accepts only `sub` (non-empty), a valid `email` and `email_verified === true`; anything else is null. */
export function parseUserInfo(json: unknown): VerifiedIdentity | null {
  if (!json || typeof json !== "object") return null;
  const o = json as Record<string, unknown>;
  if (typeof o.sub !== "string" || !SUB.test(o.sub)) return null;
  if (typeof o.email !== "string" || !EMAIL.test(o.email)) return null;
  if (o.email_verified !== true) return null;
  return { sub: o.sub, email: o.email };
}

/**
 * Calls UserInfo with the SAME bearer used for Sheets (header only, never in the URL). Any failure,
 * timeout, abort or invalid payload resolves to null: identity is optional, authorization is not.
 */
export async function fetchUserInfo(
  token: string,
  options: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetchFn?: typeof fetch;
  } = {},
): Promise<VerifiedIdentity | null> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? IDENTITY_TIMEOUT_MS,
  );
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);
  try {
    if (options.signal?.aborted) return null;
    const response = await (options.fetchFn ?? fetch)(USERINFO_URL, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseUserInfo(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}
