import { sheetSchemas } from "../sheets/schema";
import {
  BASE_DATE,
  buildRow,
  equalSplit,
  monthOf,
  pad,
  reais,
  type LabModel,
  type LabTables,
} from "./lab-model";

/** Renderiza o modelo-fonte nas tabelas canônicas das 14 abas (colunas automáticas já coerentes). */
export function render(model: LabModel): LabTables {
  const tables: LabTables = {};
  const put = (key: Parameters<typeof buildRow>[0], rows: unknown[][]) => {
    const schema = sheetSchemas.find((item) => item.key === key)!;
    tables[schema.name] = [[...schema.headers], ...rows];
  };
  const all = sheetSchemas.map((s) => s.key);
  all.forEach((key) => put(key, []));
  put(
    "people",
    model.people.map((p) =>
      buildRow("people", { id: p.id, name: p.name ?? "" }),
    ),
  );
  put(
    "debts",
    model.debts.map((d) => {
      const received = d.receipts.reduce((s, r) => s + r.cents, 0);
      const balance = d.originalCents - received;
      return buildRow("debts", {
        id: d.id,
        personId: d.personId,
        description: "Dívida fictícia",
        originDate: BASE_DATE,
        originalCents: reais(d.originalCents),
        adjustmentCents: 0,
        receivedCents: reais(received),
        balanceCents: reais(balance),
        scheduledCents: reais(balance),
        undatedCents: 0,
        overdueCents: 0,
        status: balance ? "Em aberto" : "Quitada",
        groupId: d.groupId ?? "",
      });
    }),
  );
  put(
    "installments",
    model.debts.map((d, i) => {
      const received = d.receipts.reduce((s, r) => s + r.cents, 0);
      return buildRow("installments", {
        id: `PAR-${pad(i + 1)}`,
        debtId: d.id,
        personId: d.personId,
        version: 1,
        number: 1,
        dueDate: BASE_DATE + 30,
        expectedCents: reais(d.originalCents),
        planState: "Ativo",
        receivedCents: reais(received),
        balanceCents: reais(d.originalCents - received),
        status: "Em aberto",
        datePrecision: "Exata",
        groupId: d.groupId ?? "",
      });
    }),
  );
  put(
    "receipts",
    model.debts.flatMap((d, i) =>
      d.receipts.map((r) =>
        buildRow("receipts", {
          id: r.id,
          debtId: d.id,
          installmentId: `PAR-${pad(i + 1)}`,
          personId: d.personId,
          date: r.date ?? "",
          amountCents: reais(r.cents),
          method: "Pix",
          referenceMonth: r.month,
          monthBasis: r.date === null ? "Competência da parcela" : "Data real",
        }),
      ),
    ),
  );
  put(
    "payables",
    model.payables.map((p) => {
      const paid = p.payments.reduce((s, x) => s + x.cents, 0);
      return buildRow("payables", {
        id: p.id,
        creditorId: p.creditorId,
        description: "Conta fictícia",
        dueDate: BASE_DATE + 60,
        originalCents: reais(p.originalCents),
        adjustmentCents: 0,
        paidCents: reais(paid),
        balanceCents: reais(p.originalCents - paid),
        status: "Em aberto",
        datePrecision: "Exata",
      });
    }),
  );
  put(
    "payments",
    model.payables.flatMap((p) =>
      p.payments.map((x) =>
        buildRow("payments", {
          id: x.id,
          payableId: p.id,
          personId: p.creditorId,
          date: x.date,
          amountCents: reais(x.cents),
          method: "Pix",
          referenceMonth: monthOf(x.date),
          monthBasis: "Data real",
        }),
      ),
    ),
  );
  put(
    "events",
    model.events.map((e) =>
      buildRow("events", {
        id: e.id,
        name: "Evento fictício",
        status: "Aberto",
        ownerId: e.ownerId,
        totalCents: reais(e.expenses.reduce((s, x) => s + x.cents, 0)),
      }),
    ),
  );
  put(
    "participants",
    model.events.flatMap((e) =>
      e.participantIds.map((id, index) => {
        const advanced = e.expenses
          .filter((x) => x.payerId === id)
          .reduce((s, x) => s + x.cents, 0);
        const share = e.expenses.reduce(
          (s, x) => s + equalSplit(x.cents, e.participantIds)[index],
          0,
        );
        return buildRow("participants", {
          id: `${e.id}-${id}`,
          eventId: e.id,
          personId: id,
          weight: 1,
          advancedCents: reais(advanced),
          shareCents: reais(share),
          transferredCents: 0,
          receivedCents: 0,
          balanceCents: reais(advanced - share),
        });
      }),
    ),
  );
  put(
    "expenses",
    model.events.flatMap((e) =>
      e.expenses.map((x) =>
        buildRow("expenses", {
          id: x.id,
          eventId: e.id,
          description: "Despesa fictícia",
          category: "Alimentação",
          date: BASE_DATE + 10,
          payerId: x.payerId,
          currency: "BRL",
          originalAmount: reais(x.cents),
          exchangeRate: 1,
          amountCents: reais(x.cents),
          installmentCount: 1,
          kind: "Despesa",
        }),
      ),
    ),
  );
  put(
    "splits",
    model.events.flatMap((e) =>
      e.expenses.flatMap((x) =>
        equalSplit(x.cents, e.participantIds).map((share, i) =>
          buildRow("splits", {
            id: `RAT-${x.id}-${i + 1}`,
            expenseId: x.id,
            personId: e.participantIds[i],
            mode: "Igual",
            weightOrValue: 1,
            eventId: e.id,
            shareCents: reais(share),
          }),
        ),
      ),
    ),
  );
  if (model.group) {
    const grouped = model.debts.filter(
      (debt) => debt.groupId === model.group!.id,
    );
    const original = grouped.reduce((sum, debt) => sum + debt.originalCents, 0);
    const received = grouped
      .flatMap((debt) => debt.receipts)
      .reduce((sum, receipt) => sum + receipt.cents, 0);
    put("debtGroups", [
      buildRow("debtGroups", {
        id: model.group.id,
        personId: model.group.personId,
        name: "Grupo fictício",
        kind: "Negociação",
        activeAgreementId: model.group.agreementId,
        originalCents: reais(original),
        receivedCents: reais(received),
        balanceCents: reais(original - received),
        overdueCents: 0,
        undatedCents: 0,
        scheduledCents: reais(original - received),
      }),
    ]);
    put("agreements", [
      buildRow("agreements", {
        id: model.group.agreementId,
        obligationId: model.group.id,
        version: 1,
        modality: "Flexível",
        status: "Ativo",
        startDate: BASE_DATE,
        datePrecision: "Exata",
        scope: "Grupo",
      }),
    ]);
    put("history", [
      buildRow("history", {
        id: "EVT-001",
        debtId: model.debts[0].id,
        kind: "Criação",
        groupId: model.group.id,
      }),
    ]);
  }
  if (model.settlement) {
    const s = model.settlement;
    put("settlements", [
      buildRow("settlements", {
        id: s.id,
        eventId: s.eventId,
        debtorId: s.debtorId,
        creditorId: s.creditorId,
        amountCents: reais(s.cents),
        kind: "Definido",
        status: "Ativo",
        date: BASE_DATE,
      }),
    ]);
  }
  return tables;
}
