import { useEffect, useRef } from "react";
import { clearEventsReturn } from "../features/events/events-return";
import { clearPeopleReturn } from "../features/people/people-return";
import { clearSearchIntent } from "../features/search/search-intent";
import { useViewScope } from "../shared/session/use-view-scope";

/**
 * Mounted once in the app layout (alive while any page can be open): clears the in-memory Back
 * return points and the pending view intents whenever the session or a privacy mode changes, so a
 * later Back or navigation never restores a person, event or query from another context.
 */
export function useHandoffGuard(): void {
  const scope = useViewScope();
  const last = useRef(scope);
  useEffect(() => {
    if (last.current === scope) return;
    last.current = scope;
    clearPeopleReturn();
    clearEventsReturn();
    clearSearchIntent("people");
    clearSearchIntent("events");
  }, [scope]);
}
