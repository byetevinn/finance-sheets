import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { monthlyTotals } from "../../domain/monthly";
import { openTotals } from "../../domain/selectors";
import { suggestSettlements } from "../../domain/settlement";
import type { LabOracle } from "./lab-oracle";

/**
 * Conciliação app × oráculo (#163/#164): executa os seletores REAIS do app (`openTotals`,
 * `monthlyTotals`, `suggestSettlements`) sobre o snapshot lido e compara, em centavos exatos,
 * com o oráculo independente. Devolve a lista de discrepâncias (vazia = concilia). Valor
 * desconhecido (`null`) nunca é tratado como zero. Não corrige nada.
 */
const sum = (values: (number | null)[]) =>
  values.some((v) => v === null)
    ? null
    : values.reduce<number>((a, v) => a + (v ?? 0), 0);
// Comparação por valor, insensível à ordem das chaves.
const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, canonical(v)]),
        )
      : value;
const same = (a: unknown, b: unknown) =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
const basisOf = (label: string | null) =>
  label === "Data real"
    ? "Data real"
    : label === "Sem referência"
      ? "Sem referência"
      : label
        ? "Competência"
        : null;

export function reconcile(
  snapshot: FinancialSnapshot,
  oracle: LabOracle,
): string[] {
  const found: string[] = [];
  const check = (what: string, app: unknown, want: unknown) => {
    if (!same(app, want))
      found.push(
        `${what}: app=${JSON.stringify(app)} oráculo=${JSON.stringify(want)}`,
      );
  };
  const unavailable = snapshot.availability?.unavailable ?? [];
  const incomplete = snapshot.availability?.incomplete ?? [];
  if (unavailable.length) found.push(`unavailable:${unavailable.join(",")}`);
  if (incomplete.length) found.push(`incomplete:${incomplete.join(",")}`);
  for (const d of snapshot.diagnostics ?? [])
    found.push(`diagnostic:${d.code}`);
  if (unavailable.length || incomplete.length) return found;

  const open = openTotals(snapshot);
  check("open", open, oracle.open);
  const monthly = Object.fromEntries(
    monthlyTotals(snapshot).map(({ month, ...rest }) => [month, rest]),
  );
  check(
    "monthly",
    monthly,
    Object.fromEntries(
      Object.entries(oracle.monthly).map(([m, v]) => [
        m,
        {
          forecastCents: v.forecastCents,
          openCents: v.openCents,
          receivedCents: v.receivedCents,
        },
      ]),
    ),
  );
  const people = new Set(snapshot.debts.map((d) => d.personId as string));
  for (const person of people) {
    const mine = snapshot.debts.filter((d) => d.personId === person);
    check(
      `person ${person}`,
      {
        originalCents: sum(mine.map((d) => d.originalCents)),
        receivedCents: sum(mine.map((d) => d.receivedCents)),
        balanceCents: sum(mine.map((d) => d.balanceCents)),
      },
      oracle.perPerson[person] ?? null,
    );
  }
  check("people count", people.size, Object.keys(oracle.perPerson).length);
  for (const group of snapshot.debtGroups)
    check(
      `group ${group.id}`,
      {
        originalCents: group.originalCents,
        receivedCents: group.receivedCents,
        balanceCents: group.balanceCents,
      },
      oracle.groups[group.id] ?? null,
    );
  // Grupos são informativos: o total a receber nunca soma grupos nem dobra dívidas.
  const groupedTwice = sum([
    ...snapshot.debts.map((d) => d.balanceCents),
    ...snapshot.debtGroups.map((g) => g.balanceCents),
  ]);
  if (
    snapshot.debtGroups.length &&
    open.receivableCents !== null &&
    groupedTwice === open.receivableCents
  )
    found.push("groups:added_to_total");

  const receiptsTotal = sum(snapshot.receipts.map((r) => r.amountCents));
  check("receipts.total", receiptsTotal, oracle.receipts.totalCents);
  check(
    "receipts.basis",
    Object.fromEntries(
      snapshot.receipts.map((r) => [r.id, basisOf(r.monthBasis)]),
    ),
    oracle.receipts.basis,
  );
  const monthlyReceived = sum(
    Object.values(monthly).map((m) => m.receivedCents),
  );
  check("receipts.in_months", monthlyReceived, oracle.receipts.inMonthsCents);
  check(
    "receipts.conservation",
    (monthlyReceived ?? NaN) + oracle.receipts.outsideMonthsCents,
    receiptsTotal,
  );
  check(
    "payments.total",
    sum(snapshot.payments.map((p) => p.amountCents)),
    oracle.payments.totalCents,
  );
  check(
    "payments.basis",
    Object.fromEntries(
      snapshot.payments.map((p) => [p.id, basisOf(p.monthBasis)]),
    ),
    oracle.payments.basis,
  );

  for (const event of snapshot.events) {
    const want = oracle.events[event.id];
    if (!want) continue;
    check(`event ${event.id}.total`, event.totalCents, want.totalCents);
    const mine = snapshot.participants.filter((p) => p.eventId === event.id);
    check(
      `event ${event.id}.balances`,
      Object.fromEntries(mine.map((p) => [p.personId, p.balanceCents])),
      want.balanceByPerson,
    );
    check(
      `event ${event.id}.shares`,
      Object.fromEntries(mine.map((p) => [p.personId, p.shareCents])),
      want.shareByPerson,
    );
    check(
      `event ${event.id}.zero_sum`,
      sum(mine.map((p) => p.balanceCents)),
      0,
    );
    const balances = mine.map((p) => ({
      id: p.personId as string,
      balanceCents: p.balanceCents as number,
    }));
    const left = new Map(balances.map((b) => [b.id, b.balanceCents]));
    for (const s of suggestSettlements(balances)) {
      left.set(s.debtorId, (left.get(s.debtorId) ?? 0) + s.amountCents);
      left.set(s.creditorId, (left.get(s.creditorId) ?? 0) - s.amountCents);
    }
    check(
      `event ${event.id}.suggestions_settle`,
      [...left.values()].every((v) => v === 0),
      true,
    );
    for (const expense of snapshot.expenses.filter(
      (x) => x.eventId === event.id,
    ))
      check(
        `expense ${expense.id}.split`,
        sum(
          snapshot.splits
            .filter((s) => s.expenseId === expense.id)
            .map((s) => s.shareCents),
        ),
        expense.amountCents,
      );
  }
  for (const [id, want] of Object.entries(oracle.settlements)) {
    const item = snapshot.settlements.find((s) => s.id === id);
    check(
      `settlement ${id}`,
      { paidCents: item?.paidCents, balanceCents: item?.balanceCents },
      want,
    );
  }
  return found;
}
