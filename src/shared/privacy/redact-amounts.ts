import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { anonymizeSnapshot, type AliasKind } from "./anonymize-snapshot";
import { redactAmounts } from "./money-mention";

export { redactAmounts };

/**
 * Presentation projection for hidden financial values. Free text cannot be reliably scanned for
 * amounts (written out in words, in any language), so free-text fields are neutralized wholesale:
 * descriptions become numbered labels; notes, routes and free history text are dropped; free
 * categories and out-of-vocabulary kinds are generalized.
 * Structured names (people, participants, groups, events) stay visible for navigation, EXCEPT names
 * that mention money (amount, currency symbol/code/unit word), which get the stable pseudonym
 * used when identification is hidden (Evento 01...). Intrinsic limit: a name that spells an amount
 * without any currency indication ("Viagem mil", "Trip five hundred") cannot be told from a normal
 * name; hide identification to neutralize every name.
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
