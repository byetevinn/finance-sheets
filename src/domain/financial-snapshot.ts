import type { SnapshotAvailability } from "./availability";

export type IsoDate = string | null;
export type MoneyCents = number;

export interface Person {
  id: string;
  name: string | null;
  nickname: string | null;
  notes: string | null;
}

export interface Debt {
  id: string;
  personId: string | null;
  description: string | null;
  category: string | null;
  originDate: IsoDate;
  originalCents: MoneyCents | null;
  adjustmentCents: MoneyCents | null;
  receivedCents: MoneyCents | null;
  balanceCents: MoneyCents | null;
  scheduledCents: MoneyCents | null;
  undatedCents: MoneyCents | null;
  overdueCents: MoneyCents | null;
  status: string | null;
  groupId: string | null;
  eventSettlementId: string | null;
}

export interface DebtGroup {
  id: string;
  activeAgreementId?: string | null;
  personId: string | null;
  name: string | null;
  kind: string | null;
  balanceCents: MoneyCents | null;
  originalCents: MoneyCents | null;
  receivedCents: MoneyCents | null;
  overdueCents: MoneyCents | null;
  undatedCents: MoneyCents | null;
  scheduledCents: MoneyCents | null;
}

export interface Agreement {
  id: string;
  obligationId: string | null;
  version: number | null;
  modality: string | null;
  status: string | null;
  startDate: IsoDate;
  datePrecision: string | null;
  monthlyMinimumCents: MoneyCents | null;
  installmentCount: number | null;
  agreedDay: number | null;
  notes: string | null;
  endDate: IsoDate;
  scope: string | null;
}

export interface Installment {
  id: string;
  debtId: string | null;
  personId: string | null;
  version: number | null;
  number: number | null;
  dueDate: IsoDate;
  expectedCents: MoneyCents | null;
  receivedCents: MoneyCents | null;
  balanceCents: MoneyCents | null;
  status: string | null;
  planState: string | null;
  forecastKind: string | null;
  datePrecision: string | null;
  historicalExpectedCents: MoneyCents | null;
  agreementId: string | null;
}

export interface Receipt {
  id: string;
  debtId: string | null;
  installmentId: string | null;
  personId: string | null;
  date: IsoDate;
  amountCents: MoneyCents | null;
  method: string | null;
  referenceMonth: string | null;
  monthBasis: string | null;
}

export interface Payable {
  id: string;
  creditorId: string | null;
  description: string | null;
  eventId: string | null;
  settlementId: string | null;
  dueDate: IsoDate;
  originalCents: MoneyCents | null;
  adjustmentCents: MoneyCents | null;
  paidCents: MoneyCents | null;
  balanceCents: MoneyCents | null;
  status: string | null;
  datePrecision: string | null;
  installmentNumber: number | null;
}

export interface Payment {
  id: string;
  payableId: string | null;
  personId: string | null;
  settlementId: string | null;
  date: IsoDate;
  amountCents: MoneyCents | null;
  method: string | null;
  referenceMonth: string | null;
  monthBasis: string | null;
}

export interface Event {
  id: string;
  name: string | null;
  kind: string | null;
  status: string | null;
  origin: string | null;
  destination: string | null;
  startDate: IsoDate;
  endDate: IsoDate;
  itinerary: string | null;
  ownerId: string | null;
  totalCents: MoneyCents | null;
  ownerBalanceCents: MoneyCents | null;
  provisionalReceivableCents: MoneyCents | null;
  provisionalPayableCents: MoneyCents | null;
  notes: string | null;
}

export interface Participant {
  id: string;
  eventId: string | null;
  personId: string | null;
  name: string | null;
  weight: number | null;
  advancedCents: MoneyCents | null;
  shareCents: MoneyCents | null;
  transferredCents: MoneyCents | null;
  receivedCents: MoneyCents | null;
  balanceCents: MoneyCents | null;
}

export interface Expense {
  id: string;
  eventId: string | null;
  description: string | null;
  category: string | null;
  date: IsoDate;
  payerId: string | null;
  currency: string | null;
  originalAmount: number | null;
  exchangeRate: number | null;
  amountCents: MoneyCents | null;
  method: string | null;
  installmentCount: number | null;
  firstDueDate: IsoDate;
  lastDueDate: IsoDate;
  purchaseId: string | null;
  kind: string | null;
  reversalId: string | null;
  installmentCents: MoneyCents | null;
}

export interface Split {
  id: string;
  expenseId: string | null;
  personId: string | null;
  eventId: string | null;
  mode: string | null;
  weightOrValue: number | null;
  shareCents: MoneyCents | null;
}

export interface Settlement {
  id: string;
  eventId: string | null;
  debtorId: string | null;
  creditorId: string | null;
  amountCents: MoneyCents | null;
  kind: string | null;
  status: string | null;
  date: IsoDate;
  obligationId: string | null;
  paidCents: MoneyCents | null;
  balanceCents: MoneyCents | null;
  parentId: string | null;
  dueDate: IsoDate;
}

export interface History {
  id: string;
  groupId?: string | null;
  recordedAt: string | null;
  effectiveDate: IsoDate;
  debtId: string | null;
  kind: string | null;
  before: string | null;
  after: string | null;
  relatedId: string | null;
  notes: string | null;
}

export interface SnapshotDiagnostic {
  code: string;
}

export interface FinancialSnapshot {
  availability?: SnapshotAvailability;
  diagnostics?: SnapshotDiagnostic[];
  people: Person[];
  debts: Debt[];
  debtGroups: DebtGroup[];
  agreements: Agreement[];
  installments: Installment[];
  receipts: Receipt[];
  payables: Payable[];
  payments: Payment[];
  events: Event[];
  participants: Participant[];
  expenses: Expense[];
  splits: Split[];
  settlements: Settlement[];
  history: History[];
}
