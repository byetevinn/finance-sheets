/**
 * Presentation-side snapshot port, mirroring the property names in docs/contrato-mvp.md.
 * Temporary: once the domain package (FS-05) exports these types, replace this file with re-exports.
 * Money = integer cents, dates = ISO yyyy-mm-dd or null, months = yyyy-mm or null.
 */
export type Cents = number;
export type Iso = string | null;
export type MonthKey = string | null;

export interface PersonView {
  id: string;
  name: string;
  nickname: string | null;
  notes: string | null;
}

export interface DebtView {
  id: string;
  personId: string;
  description: string;
  category: string | null;
  originDate: Iso;
  originalCents: Cents;
  adjustmentCents: Cents;
  receivedCents: Cents;
  balanceCents: Cents;
  scheduledCents: Cents;
  undatedCents: Cents;
  overdueCents: Cents;
  status: string;
  groupId: string | null;
  eventSettlementId: string | null;
}

export interface DebtGroupView {
  id: string;
  personId: string;
  name: string;
  kind: string | null;
  balanceCents: Cents;
  originalCents: Cents;
  receivedCents: Cents;
  overdueCents: Cents;
  undatedCents: Cents;
  scheduledCents: Cents;
}

export interface InstallmentView {
  id: string;
  debtId: string;
  personId: string;
  version: number;
  number: number;
  dueDate: Iso;
  expectedCents: Cents;
  receivedCents: Cents;
  balanceCents: Cents;
  status: string;
  planState: string;
  forecastKind: string | null;
  datePrecision: string | null;
  historicalExpectedCents: Cents | null;
  agreementId: string | null;
}

export interface AgreementView {
  id: string;
  obligationId: string;
  version: number;
  modality: string;
  status: string;
  startDate: Iso;
  datePrecision: string | null;
  monthlyMinimumCents: Cents | null;
  installmentCount: number | null;
  agreedDay: number | null;
  notes: string | null;
  endDate: Iso;
  scope: string | null;
}

export interface ReceiptView {
  id: string;
  debtId: string;
  installmentId: string | null;
  personId: string;
  date: Iso;
  amountCents: Cents;
  method: string | null;
  referenceMonth: MonthKey;
  monthBasis: string | null;
}

export interface PayableView {
  id: string;
  creditorId: string;
  description: string;
  eventId: string | null;
  settlementId: string | null;
  dueDate: Iso;
  originalCents: Cents;
  adjustmentCents: Cents;
  paidCents: Cents;
  balanceCents: Cents;
  status: string;
  datePrecision: string | null;
  installmentNumber: number | null;
}

export interface PaymentView {
  id: string;
  payableId: string;
  personId: string;
  settlementId: string | null;
  date: Iso;
  amountCents: Cents;
  method: string | null;
  referenceMonth: MonthKey;
  monthBasis: string | null;
}

export interface HistoryView {
  id: string;
  recordedAt: Iso;
  effectiveDate: Iso;
  debtId: string | null;
  kind: string;
  before: string | null;
  after: string | null;
  relatedId: string | null;
  notes: string | null;
}

export interface EventView {
  id: string;
  name: string;
  kind: string | null;
  status: string;
  origin: string | null;
  destination: string | null;
  startDate: Iso;
  endDate: Iso;
  itinerary: string | null;
  ownerId: string | null;
  totalCents: Cents;
  ownerBalanceCents: Cents;
  provisionalReceivableCents: Cents;
  provisionalPayableCents: Cents;
  notes: string | null;
}

export interface ParticipantView {
  id: string;
  eventId: string;
  personId: string;
  name: string;
  weight: number;
  advancedCents: Cents;
  shareCents: Cents;
  transferredCents: Cents;
  receivedCents: Cents;
  balanceCents: Cents;
}

export interface ExpenseView {
  id: string;
  eventId: string;
  description: string;
  category: string | null;
  date: Iso;
  payerId: string;
  currency: string;
  originalAmount: number;
  exchangeRate: number | null;
  amountCents: Cents;
  method: string | null;
  installmentCount: number | null;
  firstDueDate: Iso;
  lastDueDate: Iso;
  purchaseId: string | null;
  kind: string;
  reversalId: string | null;
  installmentCents: Cents | null;
}

export interface SplitView {
  id: string;
  expenseId: string;
  personId: string;
  eventId: string;
  mode: string;
  weightOrValue: number;
  shareCents: Cents;
}

export interface SettlementView {
  id: string;
  eventId: string;
  debtorId: string;
  creditorId: string;
  amountCents: Cents;
  kind: string;
  status: string;
  date: Iso;
  obligationId: string | null;
  paidCents: Cents;
  balanceCents: Cents;
  parentId: string | null;
  dueDate: Iso;
}

export interface SnapshotView {
  people: PersonView[];
  debts: DebtView[];
  debtGroups: DebtGroupView[];
  agreements: AgreementView[];
  installments: InstallmentView[];
  receipts: ReceiptView[];
  payables: PayableView[];
  payments: PaymentView[];
  events: EventView[];
  participants: ParticipantView[];
  expenses: ExpenseView[];
  splits: SplitView[];
  settlements: SettlementView[];
  history: HistoryView[];
}
