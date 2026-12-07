import { describe, expect, it } from "vitest";
import { fixtureDataSource } from "../fixture-data-source";
import { diagnoseSpecialReferences } from "../sheets/special-validation";
import type {
  Agreement,
  History,
  Settlement,
} from "../../domain/financial-snapshot";

const codes = (diagnostics: { code: string }[]) =>
  diagnostics.map((item) => item.code);

describe("special references", () => {
  it("validates active group agreement, status, scope and cardinality", async () => {
    const s = await fixtureDataSource.getSnapshot();
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "group_active_agreement_incompatible",
    );
    s.debtGroups[0].activeAgreementId = null;
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "group_active_agreement_missing",
    );
    s.debtGroups[0].activeAgreementId = "a1";
    s.agreements[0].status = "Cancelado";
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "group_active_agreement_incompatible",
    );
    s.agreements[0].status = "Ativo";
    s.agreements[0].modality = "Sem acordo";
    s.agreements.push({ ...s.agreements[0], id: "ACD-2" } as Agreement);
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "group_multiple_active_agreements",
    );
    s.agreements.pop();
    s.agreements[0].scope = "Dívida";
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "group_active_agreement_incompatible",
    );
  });
  it("checks formal backlinks while preserving optional and third-party references", async () => {
    const s = await fixtureDataSource.getSnapshot();
    const base: Settlement = {
      id: "ACE-1",
      eventId: "e1",
      debtorId: "p2",
      creditorId: "p1",
      amountCents: 100,
      kind: "Definido",
      status: "Ativo",
      date: null,
      obligationId: null,
      paidCents: 0,
      balanceCents: 100,
      parentId: null,
      dueDate: null,
    };
    s.settlements.push(base);
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "settlement_missing_formal_obligation",
    );
    s.debts[0].id = "DIV-1";
    s.debts[0].personId = "p2";
    s.debts[0].eventSettlementId = base.id;
    base.obligationId = "DIV-1";
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "settlement_reference_incompatible",
    );
    base.obligationId = "DIV-99";
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "settlement_reference_incompatible",
    );
    base.debtorId = "p2";
    base.creditorId = "p3";
    base.obligationId = "informação livre";
    s.debts[0].eventSettlementId = null;
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "settlement_missing_formal_obligation",
    );
    base.debtorId = "p1";
    base.creditorId = "p2";
    base.obligationId = "CTA-1";
    s.payables[0].id = "CTA-1";
    s.payables[0].settlementId = base.id;
    s.payables[0].creditorId = "p2";
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "settlement_reference_incompatible",
    );
  });
  it("validates transfer parents and active paid values without using descriptive I", async () => {
    const s = await fixtureDataSource.getSnapshot();
    const base: Settlement = {
      id: "ACE-1",
      eventId: "e1",
      debtorId: "p2",
      creditorId: "p1",
      amountCents: 100,
      kind: "Definido",
      status: "Cancelado",
      date: null,
      obligationId: null,
      paidCents: 0,
      balanceCents: 100,
      parentId: null,
      dueDate: null,
    };
    const child: Settlement = {
      ...base,
      id: "ACE-2",
      kind: "Transferência",
      status: "Ativo",
      parentId: base.id,
      obligationId: "comprovante livre",
      paidCents: 0,
    };
    s.settlements.push(base, child);
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "transfer_parent_incompatible",
    );
    child.creditorId = "p3";
    child.paidCents = 100;
    expect(codes(diagnoseSpecialReferences(s))).toEqual(
      expect.arrayContaining([
        "transfer_parent_incompatible",
        "transfer_paid_mismatch",
      ]),
    );
    child.parentId = null;
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "transfer_paid_mismatch",
    );
  });
  it("diagnoses recognized missing or incompatible history references without blocking opaque text", async () => {
    const s = await fixtureDataSource.getSnapshot();
    const history: History = {
      id: "EVT-1",
      recordedAt: null,
      effectiveDate: null,
      debtId: null,
      groupId: null,
      kind: "Criação",
      before: null,
      after: null,
      relatedId: null,
      notes: null,
    };
    s.history.push(history);
    history.relatedId = "EVE-404";
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "history_reference_missing",
    );
    history.relatedId = "texto antigo livre";
    expect(codes(diagnoseSpecialReferences(s))).not.toContain(
      "history_reference_missing",
    );
    s.receipts[0].id = "REC-1";
    history.relatedId = "REC-1";
    history.debtId = "outra-divida";
    history.kind = "Recebimento";
    expect(codes(diagnoseSpecialReferences(s))).toContain(
      "history_reference_incompatible",
    );
  });
});

it("reports missing optional history backlinks without dropping records", async () => {
  const s = await fixtureDataSource.getSnapshot();
  s.history.push({
    id: "EVT-1",
    recordedAt: null,
    effectiveDate: null,
    debtId: "missing",
    groupId: "missing",
    kind: "Criação",
    before: null,
    after: null,
    relatedId: "texto livre",
    notes: null,
  });
  expect(codes(diagnoseSpecialReferences(s))).toEqual(
    expect.arrayContaining(["history_debt_missing", "history_group_missing"]),
  );
  expect(s.history).toHaveLength(1);
});

it("resolves history references by entity, not solely by event type", async () => {
  const s = await fixtureDataSource.getSnapshot();
  s.agreements[0].id = "ACD-1";
  s.events[0].id = "EVE-1";
  s.receipts[0].id = "REC-1";
  s.people[0].id = "PES-1";
  s.expenses[0].id = "DES-1";
  const entries: Array<[string, string | null]> = [
    ["Criação", "ACD-1"],
    ["Criação", "EVE-1"],
    ["Recebimento", "REC-1"],
    ["Agrupamento", null],
    ["Correção", "PES-1"],
    ["Correção", "DES-1"],
    ["Divisão de despesa", "DES-1"],
    ["Renegociação", "texto legado"],
  ];
  s.history = entries.map(([kind, relatedId], index) => ({
    id: `EVT-${index}`,
    recordedAt: null,
    effectiveDate: null,
    debtId: null,
    groupId: null,
    kind,
    before: null,
    after: null,
    relatedId,
    notes: null,
  }));
  expect(codes(diagnoseSpecialReferences(s))).not.toContain(
    "history_reference_missing",
  );
  expect(s.history[7].relatedId).toBe("texto legado");
});
