import type { AgreementView, HistoryView } from "../lib/snapshot-view";

/** Synthetic agreements (original and renegotiated) and audit history for the demo. */
export const demoAgreements: AgreementView[] = [
  {
    id: "ag1",
    obligationId: "d3",
    version: 1,
    modality: "parcelado",
    status: "superseded",
    startDate: "2026-08-05",
    datePrecision: "exact",
    monthlyMinimumCents: null,
    installmentCount: 2,
    agreedDay: 5,
    notes: "Plano original fictício",
    endDate: "2026-09-30",
    scope: "debt",
  },
  {
    id: "ag2",
    obligationId: "d3",
    version: 2,
    modality: "flexível",
    status: "active",
    startDate: "2026-10-01",
    datePrecision: "none",
    monthlyMinimumCents: 10_000,
    installmentCount: null,
    agreedDay: null,
    notes: "Renegociado: mínimo mensal sem data fixa (fictício)",
    endDate: null,
    scope: "debt",
  },
];

export const demoHistory: HistoryView[] = [
  {
    id: "h1",
    recordedAt: "2026-10-01",
    effectiveDate: "2026-10-01",
    debtId: "d3",
    kind: "renegotiation",
    before: "v1 parcelado",
    after: "v2 flexível",
    relatedId: "ag2",
    notes: null,
  },
  {
    id: "h2",
    recordedAt: "2026-11-12",
    effectiveDate: "2026-11-12",
    debtId: "d1",
    kind: "receipt",
    before: "R$ 2.000,00",
    after: "R$ 1.500,00",
    relatedId: "r1",
    notes: "Saldo após recebimento (fictício)",
  },
];
