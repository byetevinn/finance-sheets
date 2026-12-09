/** Copyable debt summary messages (#95, #116). */
export const copyEn = {
  "copy.action": "Copy summary",
  "copy.title": "Debt summary",
  "copy.stale":
    "The last refresh failed, so these balances may be out of date. Refresh the data before copying a summary to avoid billing the wrong amount.",
  "copy.period": "Period",
  "copy.period.thisMonth": "This month",
  "copy.period.month": "Specific month",
  "copy.period.next": "Upcoming months",
  "copy.period.all": "All outstanding",
  "copy.month": "Month",
  "copy.format": "Format",
  "copy.format.plain": "Plain text",
  "copy.format.whatsapp": "WhatsApp",
  "copy.preview": "Preview",
  "copy.copy": "Copy text",
  "copy.close": "Close",
  "copy.copied": "Summary copied to the clipboard.",
  "copy.failed":
    "Automatic copy failed. The preview text was selected: copy it manually.",
  "copy.unavailable":
    "Automatic copy is not available in this browser. Select the preview text and copy it manually.",
  "copy.blocked":
    "Copy is unavailable while values or identities are hidden. Show them to generate the summary.",
  "copy.clipboardNote": "The copied text stays on this device's clipboard.",
  "copy.includeOthers": "Include other pending items",
  "copy.includeOthersHelp":
    "Earlier overdue, undated and old approximate-date items, in a separate section.",
  "copy.othersHint":
    "There are other pending items outside this period, not included in the text.",
  "copy.emptyAll": "No outstanding balance for this person.",
  "copy.emptyPeriod": "No balance attributable to this period.",
  "copy.indeterminate":
    "Balance indeterminate: some data is unknown or inconsistent. It cannot be said that there is no balance. Copy blocked.",
  "copy.partialBlocked":
    "Copy blocked: the total is uncertain. The preview shows only proven values and must not be used to bill.",
  "copy.warnTitle": "Obligations isolated from totals",
  "copy.warn.unknown": "unknown value",
  "copy.warn.unknownState": "unrecognized plan state",
  "copy.warn.unknownDate":
    "unknown or contradictory date precision or forecast nature",
  "copy.warn.divergent": "installments do not match the debt balance",
  "copy.warn.unplaced": "balance without installment detail",
  "copy.out.period": "Period",
  "copy.out.p.this": "This month",
  "copy.out.p.next": "Upcoming months, from",
  "copy.out.p.all": "All outstanding balances",
  "copy.out.overdue": "Previously overdue",
  "copy.out.overdueOther": "Overdue (outside the period)",
  "copy.out.undated": "No due date",
  "copy.out.estimated": "Estimated — approximate date (unconfirmed)",
  "copy.out.estimatedSub": "Estimated subtotal (unconfirmed)",
  "copy.out.approxOld": "Earlier approximate date (estimated, unconfirmed)",
  "copy.out.subtotal": "Subtotal",
  "copy.out.confirmedTotal": "Confirmed total for the period",
  "copy.out.others": "Other pending items (outside the period)",
  "copy.out.othersSub": "Other pending subtotal",
  "copy.out.combined": "Combined total (period + other pending)",
  "copy.out.combinedEst":
    "Combined total (period, estimated and other pending)",
  "copy.out.allTotal": "Total outstanding (all balances)",
  "copy.out.partialHead":
    "WARNING: proven partial subtotal. NOT the amount to bill: some obligations have an indeterminate or unreconciled value and are excluded from the values below.",
  "copy.out.partialConfirmed": "Partial confirmed subtotal for the period",
  "copy.out.partialCombined": "Partial combined subtotal",
  "copy.out.partialAll": "Partial subtotal of proven balances",
  "copy.out.monthly":
    "Flexible monthly minimum (by competence month, no due day)",
  "copy.out.monthlySub": "Flexible monthly minimum subtotal",
  "copy.out.monthlyOld":
    "Earlier flexible monthly minimum (by competence month, not confirmed as overdue)",
  "copy.out.combinedOf": "Combined total",
  "copy.out.c.confirmed": "confirmed",
  "copy.out.c.estimated": "estimated",
  "copy.out.c.monthly": "flexible monthly minimum",
  "copy.out.c.others": "other pending items",
  "copy.out.installment": "installment",
  "copy.out.due": "due",
  "copy.out.dueApprox": "approx. due",
  "copy.out.noDescription": "No description",
} as const;
