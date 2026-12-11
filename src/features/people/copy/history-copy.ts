import {
  indicatorCoverage,
  moduleAvailable,
  moduleCoverage,
} from "../../../domain/availability";
import { planStateOf } from "../../../domain/plan-state";
import { monthOf } from "../../../shared/lib/due-kind";
import type { Iso, SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildPayables } from "../../payables/lib/payables-model";
import { debtEvents, groupEvents } from "./history-events";
import { planProgress } from "../../receivables/copy/plan-progress";
import { buildReceivables } from "../../receivables/lib/receivables-model";

export type * from "./history-types";
import type {
  Basis,
  HistoryCopy,
  HistoryDirection,
  HistoryEvent,
  HistoryMovement,
  HistoryObligation,
  HistoryPeriod,
  HistoryWarning,
} from "./history-types";

const planOf = (s: SnapshotView, debtId: string) => {
  const p = planProgress(s, debtId);
  return p ? { total: p.total, paid: p.paid, partial: p.partial } : null;
};

const place = (date: Iso, ref: string | null) => {
  const month = monthOf(date) ?? ref;
  return {
    month,
    basis: (date ? "date" : ref ? "competence" : "none") as Basis,
  };
};

/**
 * Each side needs every module its own builder requires (receivables also needs the history
 * sheet, which "copy" does not), so a missing source degrades that side instead of throwing.
 */
const sideOk = (s: SnapshotView, rec: boolean) =>
  rec
    ? moduleAvailable(s, "copy") &&
      moduleAvailable(s, "receivables") &&
      moduleCoverage(s, "copy") === "available" &&
      indicatorCoverage(s, "debts") === "available"
    : moduleAvailable(s, "payables") &&
      moduleCoverage(s, "payables") === "available" &&
      indicatorCoverage(s, "payables") === "available";

/** Months that carry any placed movement, for the custom-period pickers. */
export function historyMonths(s: SnapshotView, personId: string): string[] {
  const set = new Set<string>();
  const debts = new Set(
    s.debts.filter((d) => d.personId === personId).map((d) => d.id),
  );
  const pays = new Set(
    s.payables.filter((p) => p.creditorId === personId).map((p) => p.id),
  );
  for (const r of s.receipts)
    if (r.debtId && debts.has(r.debtId)) {
      const m = place(r.date, r.referenceMonth).month;
      if (m) set.add(m);
    }
  for (const x of s.payments)
    if (x.payableId && pays.has(x.payableId)) {
      const m = place(x.date, x.referenceMonth).month;
      if (m) set.add(m);
    }
  return [...set].sort();
}

/**
 * Individual financial history of one person from the Receivables/Payables rows already built
 * (canonical ID, centavos). Movements are placed by real date, else by informed competence, else
 * left undated (never given a date). Current balances stay a separate position from the period.
 * Anything unproven (unavailable/incomplete source, unknown amount, movements that do not add up
 * to the registered total, incomplete history records) raises a warning and blocks the copy.
 */
export function buildHistoryCopy(
  s: SnapshotView,
  personId: string,
  period: HistoryPeriod,
  today: string,
): HistoryCopy {
  const warnings = new Set<HistoryWarning>();
  const recOk = sideOk(s, true);
  const payOk = sideOk(s, false);
  if (!recOk || !payOk) warnings.add("side");
  if (indicatorCoverage(s, "history") !== "available") warnings.add("records");
  const obligations: HistoryObligation[] = [];
  const all: HistoryMovement[] = [];
  const facts = new Map<string, HistoryEvent>();
  const inRange = (m: string | null) =>
    period.kind === "all" || (m !== null && m >= period.from && m <= period.to);

  if (recOk)
    for (const r of buildReceivables(s).rows.filter(
      (x) => x.debt.personId === personId,
    )) {
      const d = r.debt;
      if (r.uncertain) warnings.add("unknown");
      let sum: number | null = 0;
      for (const x of r.receipts) {
        if (x.amountCents === null) {
          sum = null;
          warnings.add("unknown");
          continue;
        }
        if (sum !== null) sum += x.amountCents;
        all.push({
          key: `r:${x.id}`,
          direction: "received",
          obligationId: d.id,
          description: d.description,
          date: x.date,
          referenceMonth: x.referenceMonth,
          basis: place(x.date, x.referenceMonth).basis,
          amountCents: x.amountCents,
        });
      }
      if (d.receivedCents !== null && sum !== null && sum !== d.receivedCents)
        warnings.add("divergent");
      // original + adjustments - received must equal the registered balance (never recomputed).
      if (r.diverges) warnings.add("divergent");
      const proven = planOf(s, d.id);
      if (proven && proven.paid === proven.total && (d.balanceCents ?? 0) > 0)
        warnings.add("divergent");
      if (d.balanceCents === null || d.receivedCents === null)
        warnings.add("unknown");
      for (const e of debtEvents(r)) facts.set(e.key, e);
      const plans = new Set(
        r.installments
          .filter((i) => planStateOf(i) === "inactive")
          .map((i) => i.version),
      );
      obligations.push({
        id: d.id,
        direction: "received",
        description: d.description,
        originalCents: d.originalCents,
        adjustmentCents: d.adjustmentCents,
        settledCents: d.receivedCents,
        balanceCents: d.balanceCents,
        settled: d.balanceCents === 0,
        agreements: r.agreements.map((a) => ({
          id: a.id,
          version: a.version,
          modality: a.modality,
          status: a.status,
          startDate: a.startDate,
          installmentCount: a.installmentCount,
        })),
        supersededVersions: plans.size,
        plan: proven,
        records: r.history.map((h) => ({
          id: h.id,
          date: h.effectiveDate,
          kind: h.kind,
        })),
      });
    }
  if (payOk)
    for (const r of buildPayables(s, today).rows.filter(
      (x) => x.payable.creditorId === personId,
    )) {
      const p = r.payable;
      if (r.uncertain) warnings.add("unknown");
      let sum: number | null = 0;
      for (const x of r.payments) {
        if (x.amountCents === null) {
          sum = null;
          warnings.add("unknown");
          continue;
        }
        if (sum !== null) sum += x.amountCents;
        all.push({
          key: `p:${x.id}`,
          direction: "paid",
          obligationId: p.id,
          description: p.description,
          date: x.date,
          referenceMonth: x.referenceMonth,
          basis: place(x.date, x.referenceMonth).basis,
          amountCents: x.amountCents,
        });
      }
      if (p.paidCents !== null && sum !== null && sum !== p.paidCents)
        warnings.add("divergent");
      if (r.diverges) warnings.add("divergent");
      if (p.balanceCents === null || p.paidCents === null)
        warnings.add("unknown");
      obligations.push({
        id: p.id,
        direction: "paid",
        description: p.description,
        originalCents: p.originalCents,
        adjustmentCents: p.adjustmentCents,
        settledCents: p.paidCents,
        balanceCents: p.balanceCents,
        settled: p.balanceCents === 0,
        agreements: [],
        supersededVersions: 0,
        plan: null,
        records: [],
      });
    }

  if (recOk) for (const e of groupEvents(s, personId)) facts.set(e.key, e);
  const events = [...facts.values()]
    .filter((e) => period.kind === "all" || inRange(monthOf(e.date)))
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        a.key.localeCompare(b.key),
    );
  const movements = all
    .filter((m) => inRange(place(m.date, m.referenceMonth).month))
    .sort(
      (a, b) =>
        (a.date ?? a.referenceMonth ?? "9999").localeCompare(
          b.date ?? b.referenceMonth ?? "9999",
        ) || a.key.localeCompare(b.key),
    );
  // Receivable and payable IDs live in different tables and may coincide: key by direction + ID.
  const inPeriod = new Set(
    movements.map((m) => `${m.direction}:${m.obligationId}`),
  );
  const listed = obligations
    .filter(
      (o) => period.kind === "all" || inPeriod.has(`${o.direction}:${o.id}`),
    )
    .sort(
      (a, b) =>
        (a.description ?? "").localeCompare(b.description ?? "") ||
        a.id.localeCompare(b.id),
    );
  const total = (dir: HistoryDirection) =>
    movements
      .filter((m) => m.direction === dir)
      .reduce((t, m) => t + m.amountCents, 0);
  const blocked = warnings.size > 0;
  return {
    personId,
    personName: s.people.find((p) => p.id === personId)?.name ?? null,
    period,
    obligations: listed,
    movements,
    events,
    undatedOutside:
      period.kind === "all"
        ? 0
        : all.filter((m) => m.basis === "none").length +
          [...facts.values()].filter((e) => !monthOf(e.date)).length,
    receivedCents: blocked ? null : total("received"),
    paidCents: blocked ? null : total("paid"),
    settledCount: listed.filter((o) => o.settled).length,
    warnings: [...warnings],
    copyable:
      !blocked &&
      (listed.length > 0 || movements.length > 0 || events.length > 0),
  };
}
