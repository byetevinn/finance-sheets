import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { MASK } from "../ui/CurrencyText";
import { anonymizeSnapshot, type AliasKind } from "./anonymize-snapshot";

/** "R$ 1.234,56", "1.234,56", "12,50" or "12.50" fragments. Best effort only, see below. */
const AMOUNT =
  /R\$\s*-?\d[\d.,]*|\b\d{1,3}(?:\.\d{3})+(?:,\d{2})?\b|\b\d+[.,]\d{2}\b/g;

export const redactAmounts = (text: string | null): string | null =>
  text === null ? null : text.replace(AMOUNT, MASK);

/**
 * Presentation projection for hidden financial values. Free text cannot be reliably scanned for
 * amounts (written out in words, in any language), so instead of pretending to detect them the
 * free-text fields are neutralized wholesale: descriptions become numbered labels, notes,
 * routes and free history text are dropped, free categories and out-of-vocabulary kinds are
 * generalized. Structured names (people, participants, groups, events) stay for navigation, with
 * only numeric-looking fragments masked as a last line of defense. A name that spells out an
 * amount in words is therefore NOT covered: hide identification to neutralize names too.
 */
export function redactSnapshotAmounts(
  s: FinancialSnapshot,
  label: (kind: AliasKind, n: number) => string,
): FinancialSnapshot {
  const t = anonymizeSnapshot(s, label, { names: false });
  return {
    ...t,
    people: t.people.map((x) => ({ ...x, name: redactAmounts(x.name) })),
    debtGroups: t.debtGroups.map((x) => ({
      ...x,
      name: redactAmounts(x.name),
    })),
    events: t.events.map((x) => ({ ...x, name: redactAmounts(x.name) })),
    participants: t.participants.map((x) => ({
      ...x,
      name: redactAmounts(x.name),
    })),
  };
}
