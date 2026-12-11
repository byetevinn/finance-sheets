/**
 * In-memory return point: when the user leaves a person (to Receivables, Payables, Agenda or an
 * event) the browser Back lands on the same person and tab. Never persisted, never in the URL;
 * cleared by any explicit navigation (menu, search) so it only serves the Back button.
 */
export interface PeopleReturn {
  personId: string;
  tab: string;
  query: string;
  /** Session/privacy scope the point was recorded in (flags only, no personal text). */
  scope: string;
}

let pending: PeopleReturn | null = null;

export const setPeopleReturn = (value: PeopleReturn): void => {
  pending = value;
};
/** Only a return recorded in the same session and privacy scope is ever restored. */
export const peekPeopleReturn = (scope: string): PeopleReturn | null =>
  pending && pending.scope === scope ? pending : null;
export const clearPeopleReturn = (): void => {
  pending = null;
};
