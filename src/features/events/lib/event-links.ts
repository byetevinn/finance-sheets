import type {
  SettlementView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";

/** Where an event settlement's obligation lives, by canonical IDs; null when it cannot be proven. */
export type ObligationLink =
  | { to: "receivables"; personId: string }
  | { to: "payables"; creditorId: string };

/**
 * Event → obligation. Only a debt/payable that really exists in the snapshot and points back to
 * the settlement (its own reference or the settlement's obligation reference) is linked; the
 * person must be in the registry. Names are never used and nothing is inferred from direction.
 */
export function settlementLink(
  s: SnapshotView,
  x: SettlementView,
): ObligationLink | null {
  const known = (id: string | null) =>
    !!id && s.people.some((p) => p.id === id);
  const debt = s.debts.find(
    (d) =>
      d.eventSettlementId === x.id ||
      (x.obligationId !== null && d.id === x.obligationId),
  );
  if (debt && known(debt.personId))
    return { to: "receivables", personId: debt.personId as string };
  const pay = s.payables.find(
    (p) =>
      p.settlementId === x.id ||
      (x.obligationId !== null && p.id === x.obligationId),
  );
  if (pay && known(pay.creditorId))
    return { to: "payables", creditorId: pay.creditorId as string };
  return null;
}

/** Obligation → event: the existing event a debt (via its settlement) or a payable came from. */
export function originEventId(
  s: SnapshotView,
  ref: { debtId: string } | { payableId: string },
): string | null {
  const exists = (id: string | null) =>
    !!id && s.events.some((e) => e.id === id);
  if ("debtId" in ref) {
    const debt = s.debts.find((d) => d.id === ref.debtId);
    const settlement = debt?.eventSettlementId
      ? s.settlements.find((x) => x.id === debt.eventSettlementId)
      : undefined;
    return exists(settlement?.eventId ?? null) ? settlement!.eventId : null;
  }
  const pay = s.payables.find((p) => p.id === ref.payableId);
  if (!pay) return null;
  if (exists(pay.eventId)) return pay.eventId;
  const settlement = pay.settlementId
    ? s.settlements.find((x) => x.id === pay.settlementId)
    : undefined;
  return exists(settlement?.eventId ?? null) ? settlement!.eventId : null;
}
