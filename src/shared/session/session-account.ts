import { normalizeHint, type AccountRecord } from "./account-preference";
import type { AuthFailure, AuthorizeOptions } from "./ports";

export interface ConnectOptions {
  /** Explicit choice from the login UI; undefined keeps the stored preference as is. */
  remember?: boolean;
  /** Optional, unverified e-mail typed by the user (login_hint). */
  hint?: string | null;
  /** Account switch: no hint, explicit account chooser. */
  fresh?: boolean;
  /** Controlled recovery attempt: prompt 'none', never shows UI, falls back on any failure. */
  recover?: boolean;
}

type Remember = Extract<AccountRecord, { kind: "remember" }>;
export const rememberOf = (pref: AccountRecord | null): Remember | null =>
  pref?.kind === "remember" ? pref : null;

export const reasonOf = (e: unknown): AuthFailure | undefined =>
  (e as { reason?: AuthFailure } | null)?.reason;

/** Hint used for this attempt: typed > saved; never after a switch. Preference ≠ proof of login. */
export function hintFor(
  o: ConnectOptions,
  pref: AccountRecord | null,
): string | null {
  if (o.fresh) return normalizeHint(o.hint);
  return normalizeHint(o.hint) ?? rememberOf(pref)?.hint ?? null;
}

/** 'none' for recovery, chooser for a switch, '' for a remembered account, GIS default otherwise. */
export function authorizeArgs(
  o: ConnectOptions,
  pref: AccountRecord | null,
): AuthorizeOptions {
  const hint = hintFor(o, pref);
  const prompt = o.recover
    ? "none"
    : o.fresh
      ? "select_account"
      : rememberOf(pref)
        ? ""
        : undefined;
  return {
    ...(hint ? { hint } : {}),
    ...(prompt !== undefined ? { prompt } : {}),
  };
}

/** Preference to store after a valid token AND a real spreadsheet read. `"keep"` leaves it alone. */
export function preferenceAfterSuccess(
  o: ConnectOptions,
  pref: AccountRecord | null,
  hint: string | null,
): AccountRecord | null | "keep" {
  if (o.recover) return "keep";
  if (o.remember === false) return null;
  const saved = rememberOf(pref);
  if (o.remember === true || saved) {
    return {
      v: 1,
      kind: "remember",
      ...(hint ? { hint } : {}),
      ...(saved?.noAuto ? { noAuto: true as const } : {}),
    };
  }
  return pref ? null : "keep"; // a stale sign-out marker ends with an explicit sign-in
}

/** Failures that mean "not signed in", not "broken": show the sign-in panel. */
export const isSoftFailure = (r: AuthFailure | undefined): boolean =>
  r === "cancelled" || r === "popup-blocked" || r === "interaction-required";
