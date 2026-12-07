import { SessionGate } from "../../shared/session/SessionGate";
import { EventsView } from "./EventsView";

export function EventsPage() {
  return (
    <SessionGate>
      {(snapshot) => <EventsView snapshot={snapshot} />}
    </SessionGate>
  );
}
