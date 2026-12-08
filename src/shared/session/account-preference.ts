/**
 * Minimal, non-credential account preference. Never holds tokens, ID tokens, the UserInfo response
 * or financial data. `sub` (Google's stable account ID) comes only from a VERIFIED identity, i.e.
 * UserInfo called with the same bearer that read the spreadsheet; `label` is the masked e-mail for
 * display. `legacyHint` is a migrated, unverified e-mail from the first #60 build: a hint, never an identity.
 */
export const ACCOUNT_KEY = "finance-sheets:account:v1";

export type AccountRecord =
  | {
      v: 2;
      kind: "remember";
      sub?: string;
      label?: string;
      legacyHint?: string;
      noAuto?: true;
    }
  | { v: 2; kind: "signedOut" };

export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AccountStore {
  read(): AccountRecord | null;
  write(record: AccountRecord): void;
  clear(): void;
  /** Notifies changes made by OTHER tabs only. */
  subscribe(listener: (record: AccountRecord | null) => void): () => void;
}

const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,}$/;
const SUB = /^[\w.-]{1,128}$/;
const LABEL = /^[^\s@•]•••@[^\s@]{1,190}$/;

export const normalizeHint = (
  value: string | null | undefined,
): string | null => {
  const v = (value ?? "").trim();
  return v.length <= 254 && EMAIL.test(v) ? v : null;
};

/** a•••@domain: enough to recognise the account, never the full address. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

/** Strict validation; v1 records are migrated (their e-mail becomes an unverified legacy hint). */
export function parseRecord(raw: string | null): AccountRecord | null {
  if (!raw || raw.length > 800) return null;
  try {
    const o = JSON.parse(raw) as Record<string, unknown> | null;
    if (!o || typeof o !== "object" || (o.v !== 1 && o.v !== 2)) return null;
    if (o.kind === "signedOut") return { v: 2, kind: "signedOut" };
    if (o.kind !== "remember") return null;
    const noAuto = o.noAuto === true ? { noAuto: true as const } : {};
    if (o.v === 1) {
      if (o.hint === undefined) return { v: 2, kind: "remember", ...noAuto };
      const legacy = normalizeHint(String(o.hint));
      return legacy
        ? { v: 2, kind: "remember", legacyHint: legacy, ...noAuto }
        : null;
    }
    const sub = o.sub === undefined ? undefined : String(o.sub);
    const label = o.label === undefined ? undefined : String(o.label);
    const legacy =
      o.legacyHint === undefined
        ? undefined
        : normalizeHint(String(o.legacyHint));
    if (sub !== undefined && !SUB.test(sub)) return null;
    if (label !== undefined && !LABEL.test(label)) return null;
    if (o.legacyHint !== undefined && !legacy) return null;
    return {
      v: 2,
      kind: "remember",
      ...(sub ? { sub } : {}),
      ...(label ? { label } : {}),
      ...(legacy ? { legacyHint: legacy } : {}),
      ...noAuto,
    };
  } catch {
    return null;
  }
}

/** localStorage-backed store. Blocked/corrupt storage degrades to memory-only. */
export function createAccountStore(
  storage: AccountStorage | null,
  events?: Pick<Window, "addEventListener" | "removeEventListener">,
): AccountStore {
  let memory: AccountRecord | null = null;
  let usable = storage !== null;
  const raw = (): string | null => {
    if (!usable) return null;
    try {
      return storage?.getItem(ACCOUNT_KEY) ?? null;
    } catch {
      usable = false;
      return null;
    }
  };
  return {
    read() {
      const text = raw();
      if (!usable) return memory;
      const record = parseRecord(text);
      if (text !== null && !record) this.clear(); // corrupt: drop it
      return record;
    },
    write(record) {
      memory = record;
      if (!usable) return;
      try {
        storage?.setItem(ACCOUNT_KEY, JSON.stringify(record));
      } catch {
        usable = false;
      }
    },
    clear() {
      memory = null;
      if (!usable) return;
      try {
        storage?.removeItem(ACCOUNT_KEY);
      } catch {
        usable = false;
      }
    },
    subscribe(listener) {
      if (!events) return () => {};
      const onStorage = (e: Event) => {
        const s = e as StorageEvent;
        if (s.key !== null && s.key !== ACCOUNT_KEY) return;
        listener(s.key === null ? null : parseRecord(s.newValue));
      };
      events.addEventListener("storage", onStorage);
      return () => events.removeEventListener("storage", onStorage);
    },
  };
}

export const memoryAccountStore = (): AccountStore => createAccountStore(null);
