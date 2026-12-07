import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPrivacyStore, type PrivacyStore } from "./privacy-store";

/** Default store is fail-closed (hidden) so a missing provider can never leak values. */
const FAIL_CLOSED = createPrivacyStore(null);
const PrivacyContext = createContext<PrivacyStore>(FAIL_CLOSED);

export function PrivacyProvider({
  store,
  children,
}: {
  store: PrivacyStore;
  children: ReactNode;
}) {
  return (
    <PrivacyContext.Provider value={store}>{children}</PrivacyContext.Provider>
  );
}

export function usePrivacy(): { hidden: boolean; toggle: () => void } {
  const store = useContext(PrivacyContext);
  const hidden = useSyncExternalStore(
    store.subscribe,
    store.getHidden,
    store.getHidden,
  );
  return { hidden, toggle: store.toggle };
}
