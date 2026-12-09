/** Integrated dashboard (#89): attention, upcoming due dates, per-indicator help and drill-down. */
export const dashboardEn = {
  "dash.attention": "Attention center",
  "dash.attention.help":
    "Each row is its own population, counted once: overdue only with a confirmed past date; approximate or flexible dates never count as overdue; no-deadline has no date at all. The amount beside it is informative.",
  "dash.attention.empty": "Nothing needs attention right now.",
  "dash.attention.overdueReceivables": "Overdue receivables",
  "dash.attention.overduePayables": "Overdue payables",
  "dash.attention.upcoming": "Due in the next 7 days",
  "dash.attention.undatedReceivables": "Receivables without a deadline",
  "dash.attention.undatedPayables": "Payables without a deadline",
  "dash.attention.pendingSettlements": "Pending event settlements",
  "dash.attention.open": "Open records",
  "dash.upcoming": "Upcoming due dates",
  "dash.upcoming.empty": "Nothing due in the next 7 days.",
  "dash.upcoming.seeAgenda": "See full agenda",
  "dash.nowVsPeriod":
    "Current balances show today's position; the period result shows the movements of the chosen month.",
  "dash.help.label": "How this value is calculated",
  "dash.help.net":
    "Net balance = receivable − payable. Only individual obligations count; groups (informative) and provisional events are left out. If any balance is unknown, so is the total.",
  "dash.help.receivable":
    "Sum of the balances of individual debts. Group balances are informative and never added.",
  "dash.help.payable":
    "Sum of payable balances, with recorded payments already deducted.",
  "dash.help.month":
    "Result of the chosen month: receipts count in the month of their effective date; without a date, in the month of the linked installment's due date. It is not today's balance.",
  "dash.monthTable": "Detailed monthly table",
  "dash.openReceivables": "View receivables",
  "dash.openPayables": "View payables",
  "dash.openEvents": "View events",
  "dash.col.actions": "Records",
  "dash.drillHint": "Opens the list already filtered.",
  "dash.unit.debts": "debts",
  "dash.unit.payables": "bills",
  "dash.unit.entries": "installments/bills",
  "dash.unit.events": "events",
  "dash.attention.uncertain": "with an undetermined plan, not counted",
  "dash.attention.unitNote":
    "Each count uses its own unit (debts, bills, installments or events); different units are never added up.",
} as const;
