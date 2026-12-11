/**
 * In-memory return point: when the user leaves an event (to an obligation or to People) the
 * browser Back lands on the same event, tab and scope. Never persisted, never in the URL; only
 * restored in the same session and privacy scope, and cleared by any explicit navigation.
 */
export interface EventsReturn {
  eventId: string;
  tab: string;
  scope: "all" | "mine";
  /** Session + privacy scope the point was recorded in (flags only). */
  context: string;
}

let pending: EventsReturn | null = null;

export const setEventsReturn = (value: EventsReturn): void => {
  pending = value;
};
export const peekEventsReturn = (context: string): EventsReturn | null =>
  pending && pending.context === context ? pending : null;
export const clearEventsReturn = (): void => {
  pending = null;
};
