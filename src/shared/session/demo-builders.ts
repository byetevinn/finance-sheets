import type {
  DebtView,
  InstallmentView,
  PayableView,
  ReceiptView,
} from "../lib/snapshot-view";

/** Builders with neutral defaults for the synthetic demo snapshot. */
export const debt = (
  p: Partial<DebtView> & Pick<DebtView, "id" | "personId">,
): DebtView => ({
  description: "Empréstimo fictício",
  category: null,
  originDate: "2026-08-01",
  originalCents: 0,
  adjustmentCents: 0,
  receivedCents: 0,
  balanceCents: 0,
  scheduledCents: 0,
  undatedCents: 0,
  overdueCents: 0,
  status: "open",
  groupId: null,
  eventSettlementId: null,
  ...p,
});

export const inst = (
  p: Partial<InstallmentView> &
    Pick<InstallmentView, "id" | "debtId" | "personId" | "number">,
): InstallmentView => ({
  version: 1,
  dueDate: null,
  expectedCents: 0,
  receivedCents: 0,
  balanceCents: 0,
  status: "open",
  planState: "active",
  forecastKind: "confirmed",
  datePrecision: "exact",
  historicalExpectedCents: null,
  agreementId: null,
  ...p,
});

export const receipt = (
  p: Partial<ReceiptView> &
    Pick<ReceiptView, "id" | "debtId" | "personId" | "amountCents">,
): ReceiptView => ({
  installmentId: null,
  date: null,
  method: "pix",
  referenceMonth: null,
  monthBasis: null,
  ...p,
});

export const payable = (
  p: Partial<PayableView> &
    Pick<PayableView, "id" | "creditorId" | "description">,
): PayableView => ({
  eventId: null,
  settlementId: null,
  dueDate: null,
  originalCents: 0,
  adjustmentCents: 0,
  paidCents: 0,
  balanceCents: 0,
  status: "open",
  datePrecision: "exact",
  installmentNumber: null,
  ...p,
});

export const person = (id: string, name: string) => ({
  id,
  name,
  nickname: null,
  notes: null,
});
