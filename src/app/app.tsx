import { HashRouter } from "react-router-dom";
import { SessionController } from "../shared/session/session-controller";
import { SessionProvider } from "../shared/session/session-context";
import { PrivacyProvider } from "../shared/privacy/privacy-context";
import {
  PERSONAL_KEY,
  getAppPrivacyStore,
} from "../shared/privacy/privacy-store";
import { createAccountStore } from "../shared/session/account-preference";
import { SessionBench } from "../shared/session/session-bench";
import { readBuildConfig } from "../shared/session/public-config";
import { createSessionServices } from "./session-services";
import { AppLayout } from "./app-layout";

function browserAccountStore() {
  try {
    return createAccountStore(window.localStorage, window);
  } catch {
    return createAccountStore(null);
  }
}

/** Opt-in (`?bench=1`): in-memory timings, read from the console with `__fsBench.report()`. */
function optInBench(): SessionBench | undefined {
  if (new URLSearchParams(window.location.search).get("bench") !== "1")
    return undefined;
  const bench = new SessionBench();
  (window as unknown as { __fsBench: SessionBench }).__fsBench = bench;
  return bench;
}

const controller = new SessionController(
  createSessionServices(),
  readBuildConfig(),
  { accounts: browserAccountStore(), bench: optInBench() },
);

export function App() {
  return (
    <PrivacyProvider
      store={getAppPrivacyStore()}
      personalStore={getAppPrivacyStore(PERSONAL_KEY)}
    >
      <SessionProvider controller={controller}>
        <HashRouter>
          <AppLayout />
        </HashRouter>
      </SessionProvider>
    </PrivacyProvider>
  );
}
