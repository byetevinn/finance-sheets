import { isUncertain } from "../../../domain/availability";
import { isLate } from "../../../shared/lib/due-kind";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { classifyDue } from "../../receivables/copy/due-classification";
import type {
  SummaryItem,
  SummaryWarning,
} from "../../receivables/copy/debt-summary-types";

/**
 * Proven open payables to one creditor (by canonical ID), as the same `SummaryItem` slices the
 * receivable side produces, so both directions go through one placement. A payable that cannot be
 * proven (unknown/non-integer/negative balance, isolated record, balance that does not match
 * original + adjustment − paid, unrecognized date precision) is isolated: no amount of it enters a
 * total and a warning is raised. `debtId` carries the payable ID.
 */
export function collectOpenPayables(
  s: SnapshotView,
  personId: string,
  today: string,
): { items: SummaryItem[]; warnings: SummaryWarning[] } {
  const items: SummaryItem[] = [];
  const warnings: SummaryWarning[] = [];
  for (const p of s.payables.filter((x) => x.creditorId === personId)) {
    const warn = (kind: SummaryWarning["kind"]) =>
      warnings.push({ kind, debtId: p.id });
    const balance = p.balanceCents;
    if (isUncertain(s, "payables", p.id) || balance === null) {
      warn("unknown");
      continue;
    }
    if (!Number.isSafeInteger(balance)) {
      warn("unknown");
      continue;
    }
    if (balance < 0) {
      warn("divergent");
      continue;
    }
    const { originalCents: o, adjustmentCents: a, paidCents: paid } = p;
    if (o !== null && a !== null && paid !== null && o + a - paid !== balance) {
      warn("divergent");
      continue;
    }
    if (balance === 0) continue; // settled: never part of an open summary
    // Payables carry no forecast nature: only the date precision decides how firm the date is.
    const due = classifyDue({
      dueDate: p.dueDate,
      datePrecision: p.datePrecision,
      forecastKind: null,
    });
    if (due.kind === "unknown") {
      warn("unknownDate");
      continue;
    }
    items.push({
      debtId: p.id,
      description: p.description,
      number: p.installmentNumber,
      planNumber: p.installmentNumber,
      dueDate: due.dueDate,
      dueKind: due.kind,
      late:
        due.kind === "monthly" ? false : isLate(due.kind, due.dueDate, today),
      amountCents: balance,
    });
  }
  return { items, warnings };
}
