import type { ReactNode } from "react";
import { PrivacyProvider } from "../../src/shared/privacy/privacy-context";
import {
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
    <PrivacyProvider store={createPrivacyStore(memoryStorage())}>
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
