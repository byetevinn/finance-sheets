import { isoOf, type LabModel } from "./lab-model";

/**
 * Oráculo independente (#163): resultados ESPERADOS do app, em centavos, derivados apenas do
 * modelo-fonte. Não importa o renderizador nem os seletores do app, e não recebe as linhas
 * renderizadas. Regras de negócio seguem docs/contrato-mvp.md (competência do recebimento:
 * data efetiva, depois vencimento vinculado, senão só total histórico; grupos não somam).
 */
export type Basis = "Data real" | "Competência" | "Sem referência";
export type LabOracle = {
  open: {
    receivableCents: number | null;
    payableCents: number;
    netCents: number | null;
  };
  monthly: Record<
    string,
    { forecastCents: number; openCents: number; receivedCents: number }
  >;
  perPerson: Record<
    string,
    {
      originalCents: number;
      receivedCents: number;
      balanceCents: number | null;
    }
  >;
  groups: Record<
    string,
    {
      originalCents: number;
      receivedCents: number;
      balanceCents: number | null;
    }
  >;
  receipts: {
    totalCents: number;
    inMonthsCents: number;
    outsideMonthsCents: number;
    basis: Record<string, Basis>;
  };
  payments: { totalCents: number; basis: Record<string, Basis> };
  events: Record<
    string,
    {
      totalCents: number;
      shareByPerson: Record<string, number>;
      balanceByPerson: Record<string, number>;
    }
  >;
  settlements: Record<string, { paidCents: number; balanceCents: number }>;
};

const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
const month = (serial: number) => isoOf(serial).slice(0, 7);

export function oracleOf(model: LabModel): LabOracle {
  const dueOf = new Map(
    model.debts.flatMap((d) =>
      d.installments.map((i) => [i.id, i.dueDate] as const),
    ),
  );
  const perPerson: LabOracle["perPerson"] = {};
  const groups: LabOracle["groups"] = {};
  let receivable = 0;
  const monthly: LabOracle["monthly"] = {};
  const bucket = (m: string) =>
    (monthly[m] ??= { forecastCents: 0, openCents: 0, receivedCents: 0 });
  const receiptBasis: Record<string, Basis> = {};
  let received = 0;
  let inMonths = 0;
  for (const debt of model.debts) {
    const got = total(debt.receipts.map((r) => r.cents));
    const balance = debt.originalCents + debt.adjustmentCents - got;
    receivable += balance;
    const person: LabOracle["perPerson"][string] = (perPerson[debt.personId] ??=
      {
        originalCents: 0,
        receivedCents: 0,
        balanceCents: 0,
      });
    person.originalCents += debt.originalCents;
    person.receivedCents += got;
    const before = person.balanceCents;
    person.balanceCents =
      debt.balanceUnknown || before === null ? null : before + balance;
    if (debt.groupId) {
      const group: LabOracle["groups"][string] = (groups[debt.groupId] ??= {
        originalCents: 0,
        receivedCents: 0,
        balanceCents: 0,
      });
      group.originalCents += debt.originalCents;
      group.receivedCents += got;
      const before = group.balanceCents;
      group.balanceCents =
        debt.balanceUnknown || before === null ? null : before + balance;
    }
    for (const inst of debt.installments) {
      if (inst.dueDate === null) continue;
      const slot = bucket(month(inst.dueDate));
      slot.forecastCents += inst.historicalCents;
      if (inst.active)
        slot.openCents +=
          inst.expectedCents -
          total(
            debt.receipts
              .filter((r) => r.installmentId === inst.id)
              .map((r) => r.cents),
          );
    }
    for (const r of debt.receipts) {
      received += r.cents;
      const due =
        r.installmentId === null ? null : (dueOf.get(r.installmentId) ?? null);
      const when = r.date ?? due;
      receiptBasis[r.id] =
        r.date !== null
          ? "Data real"
          : due !== null
            ? "Competência"
            : "Sem referência";
      if (when !== null) {
        bucket(month(when)).receivedCents += r.cents;
        inMonths += r.cents;
      }
    }
  }
  let payableOpen = 0;
  let paid = 0;
  const paymentBasis: Record<string, Basis> = {};
  for (const p of model.payables) {
    const done = total(p.payments.map((x) => x.cents));
    payableOpen += p.originalCents + p.adjustmentCents - done;
    paid += done;
    for (const x of p.payments)
      paymentBasis[x.id] =
        x.date !== null
          ? "Data real"
          : p.dueDate !== null
            ? "Competência"
            : "Sem referência";
  }
  const unknown = model.debts.some((d) => d.balanceUnknown);
  // Movimento de cada acerto (Acertos!J): só registros ativos; Definido = pagamentos das contas
  // vinculadas + transferências filhas ativas; Transferência avulsa (sem pai) = o próprio valor;
  // filha = 0 (conta só através do pai Definido ativo); cancelados = 0.
  const movedBy = (s: LabModel["settlements"][number]): number => {
    if (s.status !== "Ativo") return 0;
    if (s.kind === "Transferência") return s.parentId === null ? s.cents : 0;
    const payments = total(
      model.payables
        .filter((p) => p.settlementId === s.id)
        .flatMap((p) => p.payments.map((x) => x.cents)),
    );
    const children = total(
      model.settlements
        .filter(
          (c) =>
            c.parentId === s.id &&
            c.kind === "Transferência" &&
            c.status === "Ativo",
        )
        .map((c) => c.cents),
    );
    return payments + children;
  };
  const events: LabOracle["events"] = {};
  for (const e of model.events) {
    const shareByPerson: Record<string, number> = {};
    const balanceByPerson: Record<string, number> = {};
    e.participantIds.forEach((id, index) => {
      const share = total(e.expenses.map((x) => x.shares[index]));
      const advanced = total(
        e.expenses.filter((x) => x.payerId === id).map((x) => x.cents),
      );
      const active = model.settlements
        .filter((s) => s.eventId === e.id)
        .map((s) => ({
          debtorId: s.debtorId,
          creditorId: s.creditorId,
          cents: movedBy(s),
        }));
      shareByPerson[id] = share;
      balanceByPerson[id] =
        advanced -
        share +
        total(active.filter((s) => s.debtorId === id).map((s) => s.cents)) -
        total(active.filter((s) => s.creditorId === id).map((s) => s.cents));
    });
    events[e.id] = {
      totalCents: total(e.expenses.map((x) => x.cents)),
      shareByPerson,
      balanceByPerson,
    };
  }
  const settlements: LabOracle["settlements"] = {};
  for (const s of model.settlements.filter((x) => x.kind === "Definido")) {
    const done = movedBy(s);
    settlements[s.id] = {
      paidCents: done,
      balanceCents: s.status === "Ativo" ? Math.max(0, s.cents - done) : 0,
    };
  }
  return {
    open: {
      receivableCents: unknown ? null : receivable,
      payableCents: payableOpen,
      netCents: unknown ? null : receivable - payableOpen,
    },
    monthly,
    perPerson,
    groups,
    receipts: {
      totalCents: received,
      inMonthsCents: inMonths,
      outsideMonthsCents: received - inMonths,
      basis: receiptBasis,
    },
    payments: { totalCents: paid, basis: paymentBasis },
    events,
    settlements,
  };
}
