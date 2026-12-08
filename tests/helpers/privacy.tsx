import type { ReactNode } from "react";
import { PrivacyProvider } from "../../src/shared/privacy/privacy-context";
import {
  PERSONAL_KEY,
  createPrivacyStore,
  type PrivacyStorage,
} from "../../src/shared/privacy/privacy-store";

export function memoryStorage(
  initial: Record<string, string> = {},
): PrivacyStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

export function VisibleValues({ children }: { children: ReactNode }) {
  return (
    <PrivacyProvider
      store={createPrivacyStore(memoryStorage())}
      personalStore={createPrivacyStore(memoryStorage(), null, PERSONAL_KEY)}
    >
      {children}
    </PrivacyProvider>
  );
}

export function HiddenValues({ children }: { children: ReactNode }) {
  return (
    <PrivacyProvider store={createPrivacyStore(null)}>
      {children}
    </PrivacyProvider>
  );
}

/** Pick each dimension independently; storage values "1" hide, absent shows. */
export function Privacy({
  values,
  personal,
  children,
}: {
  values: boolean;
  personal: boolean;
  children: ReactNode;
}) {
  return (
    <PrivacyProvider
      store={createPrivacyStore(
        memoryStorage(values ? { "fs.hideFinancialValues": "1" } : {}),
      )}
      personalStore={createPrivacyStore(
        memoryStorage(personal ? { [PERSONAL_KEY]: "1" } : {}),
        null,
        PERSONAL_KEY,
      )}
    >
      {children}
    </PrivacyProvider>
  );
}
