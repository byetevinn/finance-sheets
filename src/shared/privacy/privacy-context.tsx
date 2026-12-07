import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPrivacyStore, type PrivacyStore } from "./privacy-store";

interface Stores {
  values: PrivacyStore;
  personal: PrivacyStore;
}

/** Default stores are fail-closed (hidden) so a missing provider can never leak anything. */
const FAIL_CLOSED: Stores = {
  values: createPrivacyStore(null),
  personal: createPrivacyStore(null),
};
const PrivacyContext = createContext<Stores>(FAIL_CLOSED);

export function PrivacyProvider({
  store,
  personalStore = FAIL_CLOSED.personal,
  children,
}: {
  /** Financial values preference. */
  store: PrivacyStore;
  /** Personal identification preference. */
  personalStore?: PrivacyStore;
  children: ReactNode;
}) {
  return (
    <PrivacyContext.Provider value={{ values: store, personal: personalStore }}>
      {children}
    </PrivacyContext.Provider>
  );
}

function useFlag(store: PrivacyStore) {
  const hidden = useSyncExternalStore(
    store.subscribe,
    store.getHidden,
    store.getHidden,
  );
  return { hidden, toggle: store.toggle };
}

/** Financial values hidden? */
export function usePrivacy(): { hidden: boolean; toggle: () => void } {
  return useFlag(useContext(PrivacyContext).values);
}

/** Personal identification (names, descriptions, notes) hidden? */
export function usePersonalPrivacy(): { hidden: boolean; toggle: () => void } {
  return useFlag(useContext(PrivacyContext).personal);
}
