import { HashRouter } from "react-router-dom";
import { SessionController } from "../shared/session/session-controller";
import { SessionProvider } from "../shared/session/session-context";
import { createSessionServices } from "./session-services";
import { AppLayout } from "./app-layout";

const controller = new SessionController(createSessionServices());

export function App() {
  return (
    <SessionProvider controller={controller}>
      <HashRouter>
        <AppLayout />
      </HashRouter>
    </SessionProvider>
  );
}
