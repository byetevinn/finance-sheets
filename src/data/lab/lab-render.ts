import { sheetSchemas } from "../sheets/schema";
import { renderEvents } from "./lab-render-events";
import {
  buildRow,
  FUTURE,
  monthOf,
  PAST,
  reais,
  type LabModel,
  type LabTables,
} from "./lab-model";

/**
 * Projeta o modelo nas 14 abas canônicas simulando o recálculo do Google nas colunas "(auto)".
 * As regras daqui são do RENDERIZADOR (mock do Google); o oráculo (`lab-oracle.ts`) não as
 * reutiliza nem recebe estas linhas: ele deriva do modelo. `balanceUnknown` deixa o saldo vazio.
 */
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
// Corte entre "passado" (2025) e "futuro" (2099): independe do dia da execução.
const CUT = Math.floor((PAST + FUTURE) / 2);
export const receivedOf = (d: LabModel["debts"][number]) =>
  sum(d.receipts.map((r) => r.cents));
export const balanceOf = (d: LabModel["debts"][number]) =>
  d.originalCents + d.adjustmentCents - receivedOf(d);

export function render(model: LabModel): LabTables {
  const tables: LabTables = {};
  const put = (key: Parameters<typeof buildRow>[0], rows: unknown[][]) => {
    const schema = sheetSchemas.find((item) => item.key === key)!;
    tables[schema.name] = [[...schema.headers], ...rows];
  };
  sheetSchemas.forEach((s) => put(s.key, []));
  put(
    "people",
    model.people.map((p) =>
      buildRow("people", { id: p.id, name: p.name ?? "" }),
    ),
  );
  const installmentOf = new Map(
    model.debts.flatMap((d) => d.installments.map((i) => [i.id, i] as const)),
  );
  put(
    "debts",
    model.debts.map((d) => {
      const balance = balanceOf(d);
      const linked = d.receipts.every((r) => r.installmentId !== null);
      const buckets = { overdue: 0, undated: 0, scheduled: 0 };
      for (const i of d.installments.filter((x) => x.active)) {
        const left =
          i.expectedCents -
          sum(
            d.receipts
              .filter((r) => r.installmentId === i.id)
              .map((r) => r.cents),
          );
        if (i.dueDate === null) buckets.undated += left;
        else if (i.dueDate < CUT) buckets.overdue += left;
        else buckets.scheduled += left;
      }
      // Recebimento sem parcela impede distribuir o saldo por faixa sem inventar regra: vazio.
      const bucket = (v: number) => (linked ? reais(v) : "");
      return buildRow("debts", {
        id: d.id,
        personId: d.personId,
        description: "Dívida fictícia",
        originDate: PAST,
        originalCents: reais(d.originalCents),
        adjustmentCents: reais(d.adjustmentCents),
        receivedCents: reais(receivedOf(d)),
        balanceCents: d.balanceUnknown ? "" : reais(balance),
        scheduledCents: bucket(buckets.scheduled),
        undatedCents: bucket(buckets.undated),
        overdueCents: bucket(buckets.overdue),
        status: d.balanceUnknown ? "" : balance ? "Em aberto" : "Quitada",
        groupId: d.groupId ?? "",
      });
    }),
  );
  put(
    "installments",
    model.debts.flatMap((d) =>
      d.installments.map((i) => {
        const received = sum(
          d.receipts
            .filter((r) => r.installmentId === i.id)
            .map((r) => r.cents),
        );
        const agreement = i.active
          ? model.agreements.find(
              (a) =>
                a.scope === "Dívida" && a.obligationId === d.id && a.active,
            )
          : undefined;
        return buildRow("installments", {
          id: i.id,
          debtId: d.id,
          personId: d.personId,
          version: i.version,
          number: i.number,
          dueDate: i.dueDate ?? "",
          expectedCents: reais(i.expectedCents),
          planState: i.active ? "Ativa" : "Substituída",
          receivedCents: reais(received),
          balanceCents: reais(i.active ? i.expectedCents - received : 0),
          status: i.active ? "Em aberto" : "Substituída",
          datePrecision: i.dueDate === null ? "" : "Exata",
          groupId: d.groupId ?? "",
          agreementId: agreement?.id ?? "",
          historicalExpectedCents: reais(i.historicalCents),
        });
      }),
    ),
  );
  put(
    "receipts",
    model.debts.flatMap((d) =>
      d.receipts.map((r) => {
        const due = r.installmentId
          ? (installmentOf.get(r.installmentId)?.dueDate ?? null)
          : null;
        const reference = r.date ?? due;
        return buildRow("receipts", {
          id: r.id,
          debtId: d.id,
          installmentId: r.installmentId ?? "",
          personId: d.personId,
          date: r.date ?? "",
          amountCents: reais(r.cents),
          method: "Pix",
          groupId: d.groupId ?? "",
          referenceMonth: reference === null ? "" : monthOf(reference),
          monthBasis:
            r.date !== null
              ? "Data real"
              : due !== null
                ? "Competência da parcela"
                : "Sem referência",
        });
      }),
    ),
  );
  put(
    "payables",
    model.payables.map((p) => {
      const paid = sum(p.payments.map((x) => x.cents));
      const balance = p.originalCents + p.adjustmentCents - paid;
      return buildRow("payables", {
        id: p.id,
        creditorId: p.creditorId,
        description: "Conta fictícia",
        eventId: p.eventId ?? "",
        settlementId: p.settlementId ?? "",
        dueDate: p.dueDate ?? "",
        originalCents: reais(p.originalCents),
        adjustmentCents: reais(p.adjustmentCents),
        paidCents: reais(paid),
        balanceCents: reais(balance),
        status: balance ? "Em aberto" : "Quitada",
        datePrecision: p.dueDate === null ? "Indefinida" : "Exata",
      });
    }),
  );
  put(
    "payments",
    model.payables.flatMap((p) =>
      p.payments.map((x) => {
        const reference = x.date ?? p.dueDate;
        return buildRow("payments", {
          id: x.id,
          payableId: p.id,
          personId: p.creditorId,
          settlementId: p.settlementId ?? "",
          date: x.date ?? "",
          amountCents: reais(x.cents),
          method: "Pix",
          referenceMonth: reference === null ? "" : monthOf(reference),
          monthBasis:
            x.date !== null
              ? "Data real"
              : p.dueDate !== null
                ? "Competência da conta"
                : "Sem referência",
        });
      }),
    ),
  );
  renderEvents(model, put);
  put(
    "debtGroups",
    model.groups.map((g) => {
      const members = model.debts.filter((d) => d.groupId === g.id);
      return buildRow("debtGroups", {
        id: g.id,
        personId: g.personId,
        name: "Grupo fictício",
        kind: g.agreementId ? "Consolidado" : "Informativo",
        activeAgreementId: g.agreementId ?? "",
        originalCents: reais(sum(members.map((d) => d.originalCents))),
        receivedCents: reais(sum(members.map(receivedOf))),
        balanceCents: reais(sum(members.map(balanceOf))),
      });
    }),
  );
  put(
    "agreements",
    model.agreements.map((a) =>
      buildRow("agreements", {
        id: a.id,
        obligationId: a.obligationId,
        version: a.version,
        modality: "Pagamento flexível",
        status: a.active ? "Ativo" : "Substituído",
        startDate: PAST,
        datePrecision: "Exata",
        endDate: a.active ? "" : PAST + 100,
        scope: a.scope,
      }),
    ),
  );
  put(
    "history",
    model.history.map((h) =>
      buildRow("history", {
        id: h.id,
        debtId: h.debtId,
        kind: h.kind,
        groupId: h.groupId ?? "",
        principalAdjustment: reais(h.principalAdjustmentCents),
      }),
    ),
  );
  return tables;
}
