import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppLayout } from "../../src/app/AppLayout";
import type { FinancialSnapshot } from "../../src/domain/financial-snapshot";
import type { SessionServices } from "../../src/shared/session/ports";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import {
  clearSearchIntent,
  setSearchIntent,
} from "../../src/features/search/search-intent";
import { Privacy } from "./privacy";

/** Renders a route through the real SessionGate with an in-memory synthetic snapshot. */
export async function renderPage(
  snapshot: FinancialSnapshot,
  path: string | { pathname: string; state?: unknown },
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

const EVENT_TABS = ["summary", "expenses", "participants", "settlements"];

/**
 * Renders the events route with one event open on each section (via the in-memory search intent,
 * as a real deep navigation would) and returns every section's HTML joined.
 */
export async function renderEventSections(
  snapshot: FinancialSnapshot,
  eventId: string,
  values: boolean,
  personal: boolean,
): Promise<string> {
  const out: string[] = [];
  for (const tab of EVENT_TABS) {
    setSearchIntent({ section: "events", eventId, tab });
    out.push(await renderPage(snapshot, "/events", values, personal));
  }
  clearSearchIntent();
  return out.join("\n");
}
