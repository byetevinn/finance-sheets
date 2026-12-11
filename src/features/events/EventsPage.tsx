import { useNavigate } from "react-router-dom";
import { SECTION_PATHS } from "../../shared/lib/sections";
import { SessionGate } from "../../shared/session/SessionGate";
import { useViewScope } from "../../shared/session/use-view-scope";
import { setSearchIntent } from "../search/search-intent";
import { EventsView } from "./EventsView";
import { setEventsReturn } from "./events-return";

export function EventsPage() {
  const navigate = useNavigate();
  // The opened event, filters and Back return never survive a session or privacy-mode change.
  const context = useViewScope();
  return (
    <SessionGate module="events">
      {(snapshot) => (
        <EventsView
          key={context}
          snapshot={snapshot}
          context={context}
          onLeave={(target, from) => {
            setEventsReturn({ ...from, context });
            setSearchIntent(target);
            navigate(SECTION_PATHS[target.section]);
          }}
        />
      )}
    </SessionGate>
  );
}
