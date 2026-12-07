import { HashRouter } from "react-router-dom";
import { SessionController } from "../shared/session/session-controller";
import { SessionProvider } from "../shared/session/session-context";
import { AppLayout } from "./app-layout";

// Private services (Google auth + Sheets adapter) are connected here once the engineering modules land.
const controller = new SessionController(null);

export function App() {
  return (
    <SessionProvider controller={controller}>
      <HashRouter>
        <AppLayout />
      </HashRouter>
    </SessionProvider>
  );
}
