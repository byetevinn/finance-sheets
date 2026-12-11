import type { Iso } from "../../../shared/lib/snapshot-view";

/** Inclusive competence-month window, or the whole history. */
export type HistoryPeriod =
  { kind: "all" } | { kind: "range"; from: string; to: string };
export type HistoryDirection = "received" | "paid";
/** How a movement is placed in time: never invented. */
export type Basis = "date" | "competence" | "none";

export interface HistoryMovement {
  key: string;
  direction: HistoryDirection;
  obligationId: string;
  description: string | null;
  date: Iso;
  /** yyyy-mm competence informed by the sheet; the only placement when there is no real date. */
  referenceMonth: string | null;
  basis: Basis;
  amountCents: number;
}

export interface AgreementNote {
  id: string;
  version: number | null;
  modality: string | null;
  status: string | null;
  startDate: Iso;
  installmentCount: number | null;
}

export interface HistoryObligation {
  id: string;
  direction: HistoryDirection;
  description: string | null;
  originalCents: number | null;
  adjustmentCents: number | null;
  /** Total received/paid so far (current position, not the period). */
  settledCents: number | null;
  /** Current balance: a position at `today`, never part of the period history. */
  balanceCents: number | null;
  settled: boolean;
  agreements: AgreementNote[];
  /** Plan versions replaced by a newer one (superseded), counted from the plan rows. */
  supersededVersions: number;
  /** Proven progress of the active plan (counts from each installment); null when not provable. */
  plan: { total: number; paid: number; partial: number } | null;
  records: { id: string; date: Iso; kind: string | null }[];
}

/**
 * Agreement or history record of the person's own obligations or groups, placed by its effective
 * date only (never by competence, never inferred). Listed once by record ID; carries no amount,
 * so it can never be added to a total.
 */
export interface HistoryEvent {
  key: string;
  kind: "agreement" | "record";
  date: Iso;
  /** Obligation description, group name, or null. */
  title: string | null;
  scope: "obligation" | "group";
  version: number | null;
  modality: string | null;
  status: string | null;
  installmentCount: number | null;
  recordKind: string | null;
}

export type HistoryWarning = "side" | "unknown" | "divergent" | "records";

export interface HistoryCopy {
  personId: string;
  personName: string | null;
  period: HistoryPeriod;
  obligations: HistoryObligation[];
  /** In the period (all of them for the whole history), oldest first. */
  movements: HistoryMovement[];
  /** Agreements/records in the period by effective date (all of them for the whole history). */
  events: HistoryEvent[];
  /** Movements and events with no usable date: counted, never placed in a range. */
  undatedOutside: number;
  /** Sum of the period movements per direction; null while anything is unproven. */
  receivedCents: number | null;
  paidCents: number | null;
  settledCount: number;
  warnings: HistoryWarning[];
  copyable: boolean;
}
