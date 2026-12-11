import type { Locale } from "../../../shared/i18n/messages";
import {
  formatMonthTitle,
  formatNumericDate,
  type SummaryFormat,
} from "../../../shared/copy/copy-format";
import type {
  DebtSummary,
  MonthSection,
  SummaryItem,
} from "../../receivables/copy/debt-summary-types";
import { textKit } from "../../../shared/copy/text-kit";
import type { BilateralSummary } from "./bilateral-summary";

export type BilateralDetail = "concise" | "detailed";

/**
 * Pure formatter of the bilateral summary; its output is exactly the preview and the clipboard
 * text. It only re-words totals the model already proved (centavos, same cut both ways) and never
 * recomputes, offsets or settles anything. Callers must not pass an unproven summary.
 */
export function composeBilateral(
  b: BilateralSummary,
  locale: Locale,
  format: SummaryFormat,
  detail: BilateralDetail,
  today: string,
): string {
  const { t, money, clean, bold, bullet } = textKit(locale, format);
  const line = (i: SummaryItem): string => {
    const d: string[] = [];
    if (i.number !== null) d.push(`${t("copy.out.installment")} ${i.number}`);
    if (i.dueDate && i.dueKind !== "monthly")
      d.push(
        `${t(i.dueKind === "approximate" ? "copy.out.dueApprox" : "copy.out.due")} ${formatNumericDate(i.dueDate, locale)}`,
      );
    if (i.late) d.push(t("copy.out.c.overdue"));
    return `${bullet} ${clean(i.description ?? t("copy.out.noDescription"))} — ${money(i.amountCents)}${d.length ? ` (${d.join(", ")})` : ""}`;
  };
  const group = (title: string, items: SummaryItem[]): string[] =>
    items.length ? [bold(title), ...items.map(line)] : [];
  const monthGroups = (label: string | null, ms: MonthSection[]) =>
    ms.flatMap((m) =>
      group(
        `${label ? `${label} — ` : ""}${formatMonthTitle(m.month, locale)}`,
        m.items,
      ),
    );
  const detailLines = (s: DebtSummary): string[] => [
    ...monthGroups(null, s.months),
    ...group(t("copy.out.estimated"), s.estimated),
    ...monthGroups(t("copy.out.monthly"), s.monthly),
    ...group(t("copy.out.overdueOther"), s.others.overdue),
    ...group(t("copy.out.approxOld"), s.others.approximate),
    ...group(t("copy.out.monthlyOld"), s.others.monthly),
    ...group(t("copy.out.undated"), s.others.undated),
  ];
  const side = (
    s: DebtSummary,
    title: string,
    totalLabel: string,
    total: number,
  ): string => {
    const rows = [bold(title)];
    const lines = detail === "detailed" ? detailLines(s) : [];
    if (lines.length) rows.push(...lines);
    else if (s.kind === "empty" || s.kind === "emptyPeriod")
      rows.push(t("pcopy.b.none"));
    rows.push(bold(`${totalLabel}: ${money(total)}`));
    if (s.estimatedCents > 0 || s.monthlyCents > 0)
      rows.push(t("pcopy.b.includesEstimate"));
    return rows.join("\n");
  };

  const { period, receive, pay } = b;
  const periodLabel =
    period.kind === "all"
      ? t("copy.out.p.all")
      : period.kind === "next"
        ? `${t("copy.out.p.next")} ${formatMonthTitle(receive.summary?.start ?? today.slice(0, 7), locale)}`
        : period.kind === "thisMonth"
          ? `${t("copy.out.p.this")} (${formatMonthTitle(today.slice(0, 7), locale)})`
          : formatMonthTitle(period.month, locale);
  const net = b.netCents ?? 0;
  const netText =
    b.direction === "receive"
      ? `${t("pcopy.b.net.receive")} ${money(net)}`
      : b.direction === "pay"
        ? `${t("pcopy.b.net.pay")} ${money(-net)}`
        : `${t("pcopy.b.net.even")} (${money(0)})`;
  const blocks = [
    bold(`${t("pcopy.b.title")} — ${b.personName ?? t("ev.unknownPerson")}`),
    `${t("copy.out.period")}: ${periodLabel} · ${t("copy.out.ref")} ${formatNumericDate(today, locale)}`,
  ];
  if (receive.summary)
    blocks.push(
      side(
        receive.summary,
        t("pcopy.b.receive"),
        t("pcopy.b.totalReceive"),
        receive.totalCents ?? 0,
      ),
    );
  if (pay.summary)
    blocks.push(
      side(
        pay.summary,
        t("pcopy.b.pay"),
        t("pcopy.b.totalPay"),
        pay.totalCents ?? 0,
      ),
    );
  blocks.push(bold(`${t("pcopy.b.net")}: ${netText}`), t("pcopy.b.note"));
  return blocks.join("\n\n");
}
