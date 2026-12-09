import { maskEmail, type AccountRecord } from "./account-preference";
import type { AccountIdentity, AuthFailure, AuthorizeOptions } from "./ports";

export interface ConnectOptions {
  /** Explicit choice from the login UI; undefined keeps the stored preference as is. */
  remember?: boolean;
  /** Account switch: no hint, no comparison with the old account, explicit chooser. */
  fresh?: boolean;
  /** Controlled recovery attempt: prompt 'none', never shows UI, falls back on any failure. */
  recover?: boolean;
}

type Remember = Extract<AccountRecord, { kind: "remember" }>;
export const rememberOf = (pref: AccountRecord | null): Remember | null =>
  pref?.kind === "remember" ? pref : null;

export const reasonOf = (e: unknown): AuthFailure | undefined =>
  (e as { reason?: AuthFailure } | null)?.reason;

/** 'none' for recovery, chooser for a switch, '' for a remembered account, GIS default otherwise. */
export function authorizeArgs(
  o: ConnectOptions,
  pref: AccountRecord | null,
): AuthorizeOptions {
  const saved = o.fresh ? null : rememberOf(pref);
  // Preferred: the verified stable `sub`; a migrated e-mail is only an unverified fallback hint.
  const hint = saved?.sub ?? saved?.legacyHint;
  const prompt = o.recover
    ? "none"
    : o.fresh
      ? "select_account"
      : saved
        ? ""
        : undefined;
  return {
    ...(hint ? { hint } : {}),
    ...(prompt !== undefined ? { prompt } : {}),
  };
}

/** The account that really authorized is not the remembered one (preference ≠ proof of login). */
export function identityConflict(
  saved: Remember | null,
  identity: AccountIdentity,
): boolean {
  if (!saved) return false;
  if (saved.sub) return saved.sub !== identity.sub;
  if (saved.legacyHint)
    return saved.legacyHint.toLowerCase() !== identity.email.toLowerCase();
  return false;
}

/**
 * Preference to store after a valid token, a VERIFIED identity (or none) and a real spreadsheet
 * read. Without a verified identity nothing new is stored: a wrong account is never remembered.
 * `"keep"` leaves the stored record alone.
 */
export function preferenceAfterSuccess(
  o: ConnectOptions,
  pref: AccountRecord | null,
  identity: AccountIdentity | null,
): AccountRecord | null | "keep" {
  const saved = o.fresh ? null : rememberOf(pref);
  const verified: AccountRecord | null = identity
    ? {
        v: 2,
        kind: "remember",
        sub: identity.sub,
        label: maskEmail(identity.email),
        ...(saved?.noAuto ? { noAuto: true as const } : {}),
      }
    : null;
  if (o.recover) return saved && verified && !saved.sub ? verified : "keep"; // upgrade a migrated hint
  if (o.remember === false) return null;
  if (o.remember === true || saved)
    return verified ?? (o.fresh ? null : "keep");
  return pref ? null : "keep"; // a stale sign-out marker ends with an explicit sign-in
}

/** Failures that mean "not signed in", not "broken": show the sign-in panel. */
export const isSoftFailure = (r: AuthFailure | undefined): boolean =>
  r === "cancelled" || r === "popup-blocked" || r === "interaction-required";
