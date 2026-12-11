import { moduleAvailable } from "../../../domain/availability";
import type {
  EventView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import { eventsOf } from "../../events/lib/event-model";

export type EventLinks =
  { state: "unavailable" } | { state: "ready"; events: EventView[] };

/**
 * Events where the person is owner or participant by canonical ID. Only the link is shown:
 * provisional event balances never enter this screen's positions.
 */
export function eventLinksOf(s: SnapshotView, personId: string): EventLinks {
  if (!moduleAvailable(s, "events")) return { state: "unavailable" };
  return {
    state: "ready",
    events: eventsOf(s).filter(
      (e) =>
        e.ownerId === personId ||
        s.participants.some(
          (p) => p.eventId === e.id && p.personId === personId,
        ),
    ),
  };
}
