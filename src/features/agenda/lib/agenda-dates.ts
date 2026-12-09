/** ISO-date math, always in UTC so a local day never shifts. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type NavKey =
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "Home"
  | "End"
  | "PageUp"
  | "PageDown";

export const isNavKey = (k: string): k is NavKey =>
  [
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
    "PageUp",
    "PageDown",
  ].includes(k);

/** Last day number of a yyyy-mm month. */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Grid keyboard movement (Sunday-first weeks). Arrows move by day/week and cross month limits;
 * Home/End go to the start/end of the week; PageUp/PageDown change month keeping the day number
 * (clamped to the target month length).
 */
export function moveFocus(day: string, key: NavKey): string {
  switch (key) {
    case "ArrowLeft":
      return addDays(day, -1);
    case "ArrowRight":
      return addDays(day, 1);
    case "ArrowUp":
      return addDays(day, -7);
    case "ArrowDown":
      return addDays(day, 7);
    case "Home":
      return addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
    case "End":
      return addDays(day, 6 - new Date(`${day}T00:00:00Z`).getUTCDay());
    case "PageUp":
    case "PageDown": {
      const [y, m, d] = day.split("-").map(Number);
      const idx = y * 12 + (m - 1) + (key === "PageDown" ? 1 : -1);
      const month = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
      return `${month}-${String(Math.min(d, daysInMonth(month))).padStart(2, "0")}`;
    }
  }
}
