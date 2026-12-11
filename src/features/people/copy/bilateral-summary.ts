import {
  indicatorCoverage,
  moduleCoverage,
  moduleAvailable,
} from "../../../domain/availability";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  buildDebtSummary,
  itemMonths,
  summarizeItems,
  summaryMonths,
} from "../../receivables/copy/debt-summary-model";
import type {
  DebtSummary,
  SummaryPeriod,
} from "../../receivables/copy/debt-summary-types";
import { collectOpenPayables } from "./payable-items";

/**
 * ok: source complete and every obligation proven (an empty cut is a real zero). incomplete: the
 * source dropped records or some obligation is unproven, so nothing is totalled. unavailable: the
 * source tables are not valid.
 */
export type SideStatus = "ok" | "incomplete" | "unavailable";
export type NetDirection = "receive" | "pay" | "even";

export interface BilateralSide {
  status: SideStatus;
  /** Same cut as the other direction; null only when the source is unavailable. */
  summary: DebtSummary | null;
  /** Proven total of the cut in centavos; null when the side is not fully proven. */
  totalCents: number | null;
}

export interface BilateralSummary {
  personId: string;
  personName: string | null;
  period: SummaryPeriod;
  /** Obligations the person has to pay you. */
  receive: BilateralSide;
  /** Obligations you have to pay the person. */
  pay: BilateralSide;
  /** Informative only: receive − pay in centavos; null unless both sides are proven. */
  netCents: number | null;
  direction: NetDirection | null;
  /** Both sides proven and at least one open obligation in the cut. */
  copyable: boolean;
  /** Both sides proven and nothing open in the cut. */
  empty: boolean;
}

const proven = (kind: DebtSummary["kind"]) =>
  kind === "ok" || kind === "empty" || kind === "emptyPeriod";

function side(status: SideStatus, summary: DebtSummary | null): BilateralSide {
  if (!summary) return { status, summary, totalCents: null };
  const ok = status === "ok" && proven(summary.kind);
  return {
    status: ok ? "ok" : status === "unavailable" ? status : "incomplete",
    summary,
    totalCents: ok ? summary.combinedCents : null,
  };
}

/** Per-direction source status, from the same dependencies each side's builder requires. */
export function sideStatuses(s: SnapshotView): {
  receive: SideStatus;
  pay: SideStatus;
} {
  const of = (
    module: "copy" | "payables",
    indicator: "debts" | "payables",
  ): SideStatus =>
    !moduleAvailable(s, module)
      ? "unavailable"
      : moduleCoverage(s, module) !== "available" ||
          indicatorCoverage(s, indicator) !== "available"
        ? "incomplete"
        : "ok";
  return { receive: of("copy", "debts"), pay: of("payables", "payables") };
}

/**
 * Months for the specific-month picker: the current one plus every proven dated month of each
 * side whose source is complete. A side that is not proven is never queried (its builders would
 * throw), so the dialog still renders in its degraded state.
 */
export function bilateralMonths(
  s: SnapshotView,
  personId: string,
  today: string,
): string[] {
  const { receive, pay } = sideStatuses(s);
  const set = new Set([today.slice(0, 7)]);
  if (receive === "ok")
    for (const m of summaryMonths(s, personId, today)) set.add(m);
  if (pay === "ok")
    for (const m of itemMonths(collectOpenPayables(s, personId, today).items))
      set.add(m);
  return [...set].sort();
}

/**
 * Bilateral open-obligation summary of one person, by canonical ID, over one period cut applied
 * identically to receivables and payables. Informational groups, provisional event amounts,
 * settled and superseded plans never enter. The net is receive − pay and never offsets or settles
 * anything. A side that is unavailable, incomplete or unproven is reported as such and the other
 * side is kept; no total, net or definitive copy is fabricated for the unproven one.
 */
export function buildBilateralSummary(
  s: SnapshotView,
  personId: string,
  period: SummaryPeriod,
  today: string,
  includeOthers: boolean,
): BilateralSummary {
  const who = {
    personId,
    personName: s.people.find((p) => p.id === personId)?.name ?? null,
  };
  const { receive: recStatus, pay: payStatus } = sideStatuses(s);
  const receive = side(
    recStatus,
    recStatus !== "ok"
      ? null
      : buildDebtSummary(s, personId, period, today, includeOthers),
  );
  const pay = side(
    payStatus,
    payStatus !== "ok"
      ? null
      : summarizeItems(
          collectOpenPayables(s, personId, today),
          who,
          period,
          today,
          includeOthers,
        ),
  );
  const netCents =
    receive.totalCents === null || pay.totalCents === null
      ? null
      : receive.totalCents - pay.totalCents;
  const empty =
    netCents !== null &&
    receive.summary?.kind !== "ok" &&
    pay.summary?.kind !== "ok";
  return {
    ...who,
    period,
    receive,
    pay,
    netCents,
    direction:
      netCents === null
        ? null
        : netCents > 0
          ? "receive"
          : netCents < 0
            ? "pay"
            : "even",
    copyable: netCents !== null && !empty,
    empty,
  };
}
