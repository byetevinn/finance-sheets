/**
 * Temporary local port of the engineering rule in docs/contrato-mvp.md (deterministic matching by ID,
 * smallest balance first). Replace this file with a re-export of `suggestSettlements` from
 * `src/domain/settlement.ts` once that module is integrated; the signature is identical.
 */
export interface ParticipantBalance {
  id: string;
  balanceCents: number;
}
export interface SuggestedSettlement {
  debtorId: string;
  creditorId: string;
  amountCents: number;
}

export function suggestSettlements(
  balances: readonly ParticipantBalance[],
): SuggestedSettlement[] {
  const total = balances.reduce((a, b) => a + b.balanceCents, 0);
  if (total !== 0) throw new Error("Participant balances do not reconcile");
  const byId = (a: ParticipantBalance, b: ParticipantBalance) =>
    a.id.localeCompare(b.id, "en");
  const debtors = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ ...b }))
    .sort(byId);
  const creditors = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ ...b }))
    .sort(byId);
  const out: SuggestedSettlement[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amountCents = Math.min(
      -debtors[i].balanceCents,
      creditors[j].balanceCents,
    );
    out.push({
      debtorId: debtors[i].id,
      creditorId: creditors[j].id,
      amountCents,
    });
    debtors[i].balanceCents += amountCents;
    creditors[j].balanceCents -= amountCents;
    if (debtors[i].balanceCents === 0) i++;
    if (creditors[j].balanceCents === 0) j++;
  }
  return out;
}
