import { useNavigate } from "react-router-dom";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { useViewScope } from "../../shared/session/use-view-scope";
import { useSession } from "../../shared/session/session-context";
import { SessionGate } from "../../shared/session/SessionGate";
import { addDays } from "../agenda/lib/agenda-dates";
import { localToday } from "../receivables/copy/CopySummaryDialog";
import { setSearchIntent } from "../search/search-intent";
import type { SearchTarget } from "../search/search-index";
import { setPeopleReturn } from "./people-return";
import { PeopleView } from "./PeopleView";

/** In-memory hand-off to the source screens (same mechanism as search): ids never reach the URL. */
function targetOf(
  to: string,
  personId: string,
  eventId?: string,
): SearchTarget {
  switch (to) {
    case "receivables":
      return { section: "receivables", personId };
    case "payables":
      return { section: "payables", creditorId: personId };
    case "agenda": {
      const from = localToday();
      return {
        section: "agenda",
        personId,
        window: { from, to: addDays(from, 90) },
      };
    }
    default:
      return { section: "events", eventId };
  }
}

export function PeoplePage() {
  const navigate = useNavigate();
  // A failed refresh keeps the previous snapshot in memory; copying it could bill stale balances.
  const stale = useSession().syncStatus === "error";
  // Query, opened person and sort never survive a change of session or privacy mode.
  const scope = useViewScope();
  return (
    <SessionGate module="people">
      {(snapshot) => (
        <PeopleView
          key={scope}
          scope={scope}
          snapshot={snapshot}
          stale={stale}
          onLeave={(link, from) => {
            const target = targetOf(
              link.to,
              from.personId,
              link.to === "events" ? link.eventId : undefined,
            );
            setPeopleReturn({ ...from, scope });
            setSearchIntent(target);
            navigate(SECTION_PATHS[target.section]);
          }}
        />
      )}
    </SessionGate>
  );
}
