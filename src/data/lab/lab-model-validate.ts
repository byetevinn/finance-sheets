import type { LabModel } from "./lab-model";

/**
 * Autoverificação do cenário ANTES de renderizar: garante que o modelo é um cenário válido
 * (vínculos, unicidade, rateios que somam o total, conversão exata). Não calcula nenhum
 * resultado que o oráculo ou o app devam produzir.
 */
export function validateModel(model: LabModel): void {
  const fail = (code: string): never => {
    throw new Error(`invalid_lab_model:${code}`);
  };
  const ids = new Set<string>();
  const unique = (id: string) => {
    if (ids.has(id)) fail("duplicate_id");
    ids.add(id);
  };
  const people = new Set(model.people.map((p) => p.id));
  for (const p of model.people) unique(p.id);
  const known = (id: string | null) =>
    id !== null && !people.has(id) ? fail("person") : 0;
  const integer = (value: number) =>
    Number.isSafeInteger(value) ? 0 : fail("cents");
  const groupIds = new Set(model.groups.map((g) => g.id));
  for (const group of model.groups) {
    unique(group.id);
    known(group.personId);
  }
  for (const debt of model.debts) {
    unique(debt.id);
    known(debt.personId);
    [debt.originalCents, debt.adjustmentCents].forEach(integer);
    if (debt.groupId !== null) {
      if (!groupIds.has(debt.groupId)) fail("group");
      if (
        model.groups.find((g) => g.id === debt.groupId)!.personId !==
        debt.personId
      )
        fail("group_person");
    }
    const installments = new Set<string>();
    for (const item of debt.installments) {
      unique(item.id);
      installments.add(item.id);
      [item.expectedCents, item.historicalCents].forEach(integer);
      // Parcelas!S: plano não ativo retém MIN(previsto, recebido); evita duplicar a previsão renegociada.
      if (!item.active) {
        const got = debt.receipts
          .filter((r) => r.installmentId === item.id)
          .reduce((sum, r) => sum + r.cents, 0);
        if (item.historicalCents !== Math.min(item.expectedCents, got))
          fail("historical_replaced");
      }
    }
    for (const receipt of debt.receipts) {
      unique(receipt.id);
      integer(receipt.cents);
      if (
        receipt.installmentId !== null &&
        !installments.has(receipt.installmentId)
      )
        fail("receipt_installment");
    }
  }
  for (const payable of model.payables) {
    unique(payable.id);
    known(payable.creditorId);
    for (const payment of payable.payments) {
      unique(payment.id);
      integer(payment.cents);
    }
  }
  const events = new Set(model.events.map((e) => e.id));
  const expenseIds = new Set<string>();
  for (const event of model.events) {
    unique(event.id);
    event.participantIds.forEach(known);
    if (!event.participantIds.includes(event.ownerId)) fail("owner");
    for (const expense of event.expenses) {
      unique(expense.id);
      expenseIds.add(expense.id);
      integer(expense.cents);
      if (!event.participantIds.includes(expense.payerId)) fail("payer");
      if (expense.shares.length !== event.participantIds.length)
        fail("shares_length");
      expense.shares.forEach(integer);
      if (expense.shares.reduce((s, v) => s + v, 0) !== expense.cents)
        fail("shares_total");
      // Conversão exata: produto original × câmbio em centavos sem fração (sem regra de arredondamento).
      const converted = expense.originalAmount * expense.exchangeRate * 100;
      if (
        Math.abs(converted - expense.cents) > 1e-6 &&
        expense.kind === "Despesa"
      )
        fail("fx_not_exact");
      if ((expense.kind === "Estorno") !== expense.cents < 0)
        fail("reversal_sign");
      // Despesas!J = ±ROUND(H·I): no estorno H é a magnitude positiva e a planilha aplica o sinal.
      if (
        expense.kind === "Estorno" &&
        (expense.originalAmount <= 0 ||
          Math.abs(converted + expense.cents) > 1e-6)
      )
        fail("reversal_amount");
    }
  }
  for (const event of model.events)
    for (const expense of event.expenses)
      if (expense.reversesId !== null && !expenseIds.has(expense.reversesId))
        fail("reversal_ref");
  for (const item of model.settlements) {
    unique(item.id);
    if (!events.has(item.eventId)) fail("settlement_event");
    known(item.debtorId);
    known(item.creditorId);
    if (
      item.parentId !== null &&
      !model.settlements.some((s) => s.id === item.parentId)
    )
      fail("settlement_parent");
  }
  for (const payable of model.payables) {
    if (payable.eventId !== null && !events.has(payable.eventId))
      fail("payable_event");
    if (
      payable.settlementId !== null &&
      !model.settlements.some((s) => s.id === payable.settlementId)
    )
      fail("payable_settlement");
  }
  for (const agreement of model.agreements) {
    unique(agreement.id);
    const target =
      agreement.scope === "Grupo"
        ? groupIds.has(agreement.obligationId)
        : model.debts.some((d) => d.id === agreement.obligationId);
    if (!target) fail("agreement_target");
  }
  for (const item of model.history) {
    unique(item.id);
    if (!model.debts.some((d) => d.id === item.debtId)) fail("history_debt");
  }
  for (const item of model.debts) {
    const adjusted = model.history
      .filter((h) => h.debtId === item.id)
      .reduce((sum, h) => sum + h.principalAdjustmentCents, 0);
    if (adjusted !== item.adjustmentCents) fail("adjustment_history");
  }
}
