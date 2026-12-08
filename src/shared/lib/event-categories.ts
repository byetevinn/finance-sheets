/** Standard expense categories already known to the UI (labels `ev.cat.*`, icons). Anything else is free text. */
export const EVENT_CATEGORIES = [
  "lodging",
  "transport",
  "food",
  "tours",
  "shopping",
  "flight",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const isStandardEventCategory = (
  category: string | null,
): category is EventCategory =>
  category !== null &&
  (EVENT_CATEGORIES as readonly string[]).includes(category);
