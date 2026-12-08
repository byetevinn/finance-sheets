import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type { SheetKey } from "../../domain/availability";

type Entry = { id: string };
type Reporter = (key: SheetKey, field: string, category: string) => void;
type Link = { from: SheetKey; field: string; to: SheetKey; required?: boolean };
const links: Link[] = [
  { from: "debts", field: "personId", to: "people", required: true },
  { from: "debts", field: "groupId", to: "debtGroups" },
  { from: "debts", field: "eventSettlementId", to: "settlements" },
  { from: "debtGroups", field: "personId", to: "people", required: true },
  { from: "debtGroups", field: "activeAgreementId", to: "agreements" },
  { from: "installments", field: "debtId", to: "debts", required: true },
  { from: "installments", field: "personId", to: "people", required: true },
  { from: "installments", field: "agreementId", to: "agreements" },
  { from: "receipts", field: "debtId", to: "debts", required: true },
  { from: "receipts", field: "installmentId", to: "installments" },
  { from: "receipts", field: "personId", to: "people", required: true },
  { from: "payables", field: "creditorId", to: "people", required: true },
  { from: "payables", field: "eventId", to: "events" },
  { from: "payables", field: "settlementId", to: "settlements" },
  { from: "payments", field: "payableId", to: "payables", required: true },
  { from: "payments", field: "personId", to: "people", required: true },
  { from: "payments", field: "settlementId", to: "settlements" },
  { from: "events", field: "ownerId", to: "people", required: true },
  { from: "participants", field: "eventId", to: "events", required: true },
  { from: "participants", field: "personId", to: "people", required: true },
  { from: "expenses", field: "eventId", to: "events", required: true },
  { from: "expenses", field: "payerId", to: "people", required: true },
  { from: "expenses", field: "reversalId", to: "expenses" },
  { from: "splits", field: "eventId", to: "events", required: true },
  { from: "splits", field: "expenseId", to: "expenses", required: true },
  { from: "splits", field: "personId", to: "people", required: true },
  { from: "settlements", field: "eventId", to: "events", required: true },
  { from: "settlements", field: "debtorId", to: "people", required: true },
  { from: "settlements", field: "creditorId", to: "people", required: true },
  { from: "settlements", field: "parentId", to: "settlements" },
];

export function validatePartialSnapshot(
  s: FinancialSnapshot,
  rows: Record<string, unknown[][]>,
  unavailable: SheetKey[],
  report: Reporter,
): void {
  const blocked = (key: SheetKey) => unavailable.includes(key);
  const entries = (key: SheetKey) => s[key] as Entry[];
  const fail = (key: SheetKey, field: string, category: string) => {
    if (!blocked(key)) report(key, field, category);
  };
  const check = (
    from: SheetKey,
    field: string,
    to: SheetKey,
    values: unknown[],
    required = false,
  ) => {
    if (blocked(from)) return;
    for (const value of values) {
      if (value == null || value === "") {
        if (required) fail(from, field, "invalid_reference");
      } else if (blocked(to)) {
        fail(from, field, "dependency_unavailable");
      } else if (
        typeof value !== "string" ||
        !entries(to).some((entry) => entry.id === value)
      ) {
        fail(from, field, "invalid_reference");
      }
      if (blocked(from)) break;
    }
  };
  // Iterate to propagate a failed destination through references actually present in source rows.
  let previous = -1;
  while (previous !== unavailable.length) {
    previous = unavailable.length;
    for (const link of links) {
      check(
        link.from,
        link.field,
        link.to,
        entries(link.from).map(
          (x) => (x as unknown as Record<string, unknown>)[link.field],
        ),
        link.required,
      );
    }
    for (const item of s.agreements) {
      if (blocked("agreements")) break;
      if (item.scope !== "Dívida" && item.scope !== "Grupo")
        fail("agreements", "scope", "invalid_value");
      else
        check(
          "agreements",
          "obligationId",
          item.scope === "Dívida" ? "debts" : "debtGroups",
          [item.obligationId],
          true,
        );
    }
    check(
      "debts",
      "sharedExpenseId",
      "expenses",
      (rows.debts ?? []).filter((row) => row[0]).map((row) => row[1]),
    );
    for (const [key, column] of [
      ["installments", 16],
      ["receipts", 9],
    ] as const) {
      check(
        key,
        "groupId",
        "debtGroups",
        (rows[key] ?? []).filter((row) => row[0]).map((row) => row[column]),
      );
    }
    for (const key of ["receipts", "payments"] as const) {
      if (
        !blocked(key) &&
        s[key].some(
          (item) =>
            item.monthBasis &&
            !["Data real", "Competência da parcela", "Sem referência"].includes(
              item.monthBasis,
            ),
        )
      )
        fail(key, "monthBasis", "invalid_value");
    }
    if (!blocked("participants"))
      for (const p of s.participants) {
        const values = [
          p.advancedCents,
          p.shareCents,
          p.transferredCents,
          p.receivedCents,
          p.balanceCents,
        ];
        if (values.every((v) => v !== null)) {
          const [a, b, c, d, e] = values as number[];
          if (a - b + c - d !== e)
            fail("participants", "balanceCents", "balance_mismatch");
        }
      }
    if (!blocked("settlements"))
      for (const item of s.settlements) {
        if (item.kind && !["Definido", "Transferência"].includes(item.kind))
          fail("settlements", "kind", "invalid_value");
        if (item.status && !["Ativo", "Cancelado"].includes(item.status))
          fail("settlements", "status", "invalid_value");
      }
    if (!blocked("receipts") && !blocked("installments"))
      for (const item of s.receipts) {
        const installment = s.installments.find(
          (entry) => entry.id === item.installmentId,
        );
        if (installment && installment.debtId !== item.debtId)
          fail("receipts", "installmentId", "relationship_mismatch");
      }
    if (!blocked("splits") && !blocked("expenses")) {
      for (const item of s.splits) {
        const expense = s.expenses.find((entry) => entry.id === item.expenseId);
        if (expense && expense.eventId !== item.eventId)
          fail("splits", "eventId", "relationship_mismatch");
      }
      if (!blocked("splits"))
        for (const expense of s.expenses) {
          const shares = s.splits.filter(
            (split) => split.expenseId === expense.id,
          );
          if (
            shares.length &&
            expense.amountCents !== null &&
            shares.every((split) => split.shareCents !== null)
          ) {
            const total = shares.reduce(
              (sum, split) => sum + (split.shareCents ?? 0),
              0,
            );
            if (!Number.isSafeInteger(total) || total !== expense.amountCents) {
              fail("splits", "shareCents", "total_mismatch");
              fail("expenses", "amountCents", "total_mismatch");
            }
          }
        }
    }
  }
}
