import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppLayout } from "../../src/app/app-layout";
import type { FinancialSnapshot } from "../../src/domain/financial-snapshot";
import type { SessionServices } from "../../src/shared/session/ports";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import { Privacy } from "./privacy";

/** Renders a route through the real SessionGate with an in-memory synthetic snapshot. */
export async function renderPage(
  snapshot: FinancialSnapshot,
  path: string,
  values: boolean,
  personal: boolean,
): Promise<string> {
  const services = {
    createAuth: () => ({
      authorize: async () => {},
      getAccessToken: async () => "t",
      signOut: () => {},
      getState: () => ({ status: "authorized" as const }),
      subscribe: () => () => {},
    }),
    createSource: () => ({ getSnapshot: async () => snapshot }),
  } satisfies SessionServices;
  const controller = new SessionController(services, {
    status: "ok",
    config: { clientId: "c", spreadsheetId: "s" },
  });
  await controller.connect();
  return renderToString(
    <Privacy values={values} personal={personal}>
      <SessionProvider controller={controller}>
        <MemoryRouter initialEntries={[path]}>
          <AppLayout />
        </MemoryRouter>
      </SessionProvider>
    </Privacy>,
  ).replace(/<!-- -->/g, "");
}
