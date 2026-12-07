/**
 * Global "hide financial values" preference.
 * Only a boolean is persisted (namespaced key). Never values, tokens, IDs or snapshots.
 * Unknown storage state fails closed: values stay hidden.
 */
export const PRIVACY_KEY = "fs.hideFinancialValues";

export interface PrivacyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StorageEventSource {
  addEventListener(type: "storage", listener: (e: StorageEvent) => void): void;
  removeEventListener(
    type: "storage",
    listener: (e: StorageEvent) => void,
  ): void;
}

export interface PrivacyStore {
  getHidden(): boolean;
  setHidden(hidden: boolean): void;
  toggle(): void;
  subscribe(listener: () => void): () => void;
}

/** Missing key → visible (approved prototype default). Read failure or garbage → hidden. */
export function readHidden(storage: PrivacyStorage | null): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(PRIVACY_KEY);
    if (raw === null) return false;
    return raw !== "0";
  } catch {
    return true;
  }
}

export function createPrivacyStore(
  storage: PrivacyStorage | null,
  events: StorageEventSource | null = null,
): PrivacyStore {
  let hidden = readHidden(storage);
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const onStorage = (e: StorageEvent) => {
    if (e.key !== PRIVACY_KEY && e.key !== null) return;
    const next = readHidden(storage);
    if (next !== hidden) {
      hidden = next;
      emit();
    }
  };
  const setHidden = (value: boolean) => {
    hidden = value;
    try {
      storage?.setItem(PRIVACY_KEY, value ? "1" : "0");
    } catch {
      /* storage blocked: preference lives in memory for this session */
    }
    emit();
  };
  return {
    getHidden: () => hidden,
    setHidden,
    toggle: () => setHidden(!hidden),
    subscribe(listener) {
      if (listeners.size === 0) events?.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0)
          events?.removeEventListener("storage", onStorage);
      };
    },
  };
}

function browserStorage(): PrivacyStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Created lazily so the first read happens before the first render that needs it. */
let appStore: PrivacyStore | null = null;
export function getAppPrivacyStore(): PrivacyStore {
  appStore ??= createPrivacyStore(
    browserStorage(),
    typeof window === "undefined" ? null : window,
  );
  return appStore;
}
