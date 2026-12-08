/**
 * Minimal, non-credential account preference. Never holds tokens, IDs of accounts or financial data.
 * `hint` is an optional e-mail typed by the user to pre-select the Google account (login_hint);
 * it is NOT verified and is never derived from a TokenResponse.
 */
export const ACCOUNT_KEY = "finance-sheets:account:v1";

export type AccountRecord =
  | { v: 1; kind: "remember"; hint?: string; noAuto?: true }
  | { v: 1; kind: "signedOut" };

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

export const normalizeHint = (
  value: string | null | undefined,
): string | null => {
  const v = (value ?? "").trim();
  return v.length <= 254 && EMAIL.test(v) ? v : null;
};

/** Strict validation; anything unexpected is treated as absent. */
export function parseRecord(raw: string | null): AccountRecord | null {
  if (!raw || raw.length > 600) return null;
  try {
    const o = JSON.parse(raw) as Record<string, unknown> | null;
    if (!o || typeof o !== "object" || o.v !== 1) return null;
    if (o.kind === "signedOut") return { v: 1, kind: "signedOut" };
    if (o.kind !== "remember") return null;
    const hint =
      o.hint === undefined ? undefined : normalizeHint(String(o.hint));
    if (o.hint !== undefined && !hint) return null;
    return {
      v: 1,
      kind: "remember",
      ...(hint ? { hint } : {}),
      ...(o.noAuto === true ? { noAuto: true as const } : {}),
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

/** a***@domain: enough to recognise the account, never the full address. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}
