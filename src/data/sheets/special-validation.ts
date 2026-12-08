import type {
  FinancialSnapshot,
  SnapshotDiagnostic,
} from "../../domain/financial-snapshot";

type Entry = { id: string };
const prefixToCollection = {
  PES: "people",
  DIV: "debts",
  GRP: "debtGroups",
  ACD: "agreements",
  PAR: "installments",
  REC: "receipts",
  CTA: "payables",
  PAG: "payments",
  EVE: "events",
  PTC: "participants",
  DES: "expenses",
  RAT: "splits",
  ACE: "settlements",
  EVT: "history",
} as const;

type Prefix = keyof typeof prefixToCollection;
function prefix(value: string): Prefix | null {
  const match = /^([A-Z]{3})(?:[-_][A-Za-z0-9_-]+|[0-9]+)$/.exec(value);
  return match && match[1] in prefixToCollection ? (match[1] as Prefix) : null;
}

function identify(snapshot: FinancialSnapshot, value: string): Prefix | null {
  const exact = (Object.keys(prefixToCollection) as Prefix[]).filter((key) =>
    (snapshot[prefixToCollection[key]] as Entry[]).some(
      (entry) => entry.id === value,
    ),
  );
  return exact.length === 1
    ? exact[0]
    : exact.length > 1
      ? null
      : prefix(value);
}

export function diagnoseSpecialReferences(
  snapshot: FinancialSnapshot,
): SnapshotDiagnostic[] {
  const diagnostics: SnapshotDiagnostic[] = [];
  const report = (code: string, recordId: string) => {
    void recordId;
    diagnostics.push({ code });
  };
  for (const group of snapshot.debtGroups) {
    const active = snapshot.agreements.filter(
      (a) =>
        a.obligationId === group.id &&
        a.scope === "Grupo" &&
        a.status === "Ativo",
    );
    if (active.length > 1) report("group_multiple_active_agreements", group.id);
    if (group.activeAgreementId == null && active.length)
      report("group_active_agreement_missing", group.id);
    if (
      group.activeAgreementId != null &&
      !active.some((a) => a.id === group.activeAgreementId)
    )
      report("group_active_agreement_incompatible", group.id);
  }
  for (const item of snapshot.settlements) {
    const event = snapshot.events.find((entry) => entry.id === item.eventId);
    const parent = snapshot.settlements.find(
      (entry) => entry.id === item.parentId,
    );
    if (item.kind === "Definido" && item.parentId)
      report("defined_settlement_has_parent", item.id);
    if (
      item.kind === "Transferência" &&
      item.parentId &&
      (!parent ||
        parent.id === item.id ||
        parent.kind !== "Definido" ||
        parent.eventId !== item.eventId ||
        parent.debtorId !== item.debtorId ||
        parent.creditorId !== item.creditorId)
    )
      report("transfer_parent_incompatible", item.id);
    if (
      item.kind === "Transferência" &&
      item.status === "Ativo" &&
      item.paidCents !== null &&
      item.amountCents !== null &&
      item.paidCents !== (item.parentId ? 0 : item.amountCents)
    )
      report("transfer_paid_mismatch", item.id);
    if (item.kind !== "Definido") continue;
    const debts = snapshot.debts.filter(
      (entry) => entry.eventSettlementId === item.id,
    );
    const payables = snapshot.payables.filter(
      (entry) => entry.settlementId === item.id,
    );
    const ownerIsCreditor =
      !!event?.ownerId && event.ownerId === item.creditorId;
    const ownerIsDebtor = !!event?.ownerId && event.ownerId === item.debtorId;
    if (
      item.status === "Ativo" &&
      ((ownerIsCreditor && debts.length === 0) ||
        (ownerIsDebtor && payables.length === 0))
    )
      report("settlement_missing_formal_obligation", item.id);
    if (
      (debts.length > 0 && !ownerIsCreditor) ||
      (payables.length > 0 && !ownerIsDebtor) ||
      debts.some((entry) => entry.personId !== item.debtorId) ||
      payables.some(
        (entry) =>
          entry.creditorId !== item.creditorId ||
          (entry.eventId !== null && entry.eventId !== item.eventId),
      )
    )
      report("settlement_backlink_incompatible", item.id);
    if (!item.obligationId) continue;
    const kind = identify(snapshot, item.obligationId);
    if (
      kind &&
      kind !== "DIV" &&
      kind !== "CTA" &&
      (ownerIsCreditor || ownerIsDebtor)
    )
      report("settlement_reference_incompatible", item.id);
    if (
      kind === "DIV" &&
      (!ownerIsCreditor ||
        !debts.some((entry) => entry.id === item.obligationId))
    )
      report("settlement_reference_incompatible", item.id);
    if (
      kind === "CTA" &&
      (!ownerIsDebtor ||
        !payables.some((entry) => entry.id === item.obligationId))
    )
      report("settlement_reference_incompatible", item.id);
  }
  for (const item of snapshot.history) {
    if (
      item.debtId &&
      !snapshot.debts.some((entry) => entry.id === item.debtId)
    )
      report("history_debt_missing", item.id);
    if (
      item.groupId &&
      !snapshot.debtGroups.some((entry) => entry.id === item.groupId)
    )
      report("history_group_missing", item.id);
    if (!item.relatedId) continue;
    const kind = identify(snapshot, item.relatedId);
    if (!kind) continue;
    const entries = snapshot[prefixToCollection[kind]] as Entry[];
    if (!entries.some((entry) => entry.id === item.relatedId)) {
      report("history_reference_missing", item.id);
      continue;
    }
    if (
      kind === "REC" &&
      item.debtId &&
      snapshot.receipts.find((entry) => entry.id === item.relatedId)?.debtId !==
        item.debtId
    )
      report("history_reference_incompatible", item.id);
    if (kind === "ACD") {
      const agreement = snapshot.agreements.find(
        (entry) => entry.id === item.relatedId,
      );
      if (
        agreement &&
        ((item.debtId &&
          agreement.scope === "Dívida" &&
          agreement.obligationId !== item.debtId) ||
          (item.groupId &&
            agreement.scope === "Grupo" &&
            agreement.obligationId !== item.groupId))
      )
        report("history_reference_incompatible", item.id);
    }
  }
  return diagnostics;
}
