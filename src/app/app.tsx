import { HashRouter } from "react-router-dom";
import { SessionController } from "../shared/session/session-controller";
import { SessionProvider } from "../shared/session/session-context";
import { PrivacyProvider } from "../shared/privacy/privacy-context";
import { getAppPrivacyStore } from "../shared/privacy/privacy-store";
import { createSessionServices } from "./session-services";
import { AppLayout } from "./app-layout";

const controller = new SessionController(createSessionServices());

export function App() {
  return (
    <PrivacyProvider store={getAppPrivacyStore()}>
      <SessionProvider controller={controller}>
        <HashRouter>
          <AppLayout />
        </HashRouter>
      </SessionProvider>
    </PrivacyProvider>
  );
}
