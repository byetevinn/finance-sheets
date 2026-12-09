import type { Locale, MessageKey } from "../../../shared/i18n/messages";
import { translate } from "../../../shared/i18n/messages";
import { formatCents } from "../../../shared/ui/CurrencyText";
import { formatMonth } from "../../../shared/lib/month";
import { formatDate } from "../../../shared/lib/format-locale";
import { monthOf } from "../../../shared/lib/due-kind";
import type {
  DebtSummary,
  MonthSection,
  SummaryItem,
} from "./debt-summary-types";

export type SummaryFormat = "plain" | "whatsapp";

/** PT-BR DD/MM/YYYY, EN YYYY-MM-DD. */
export const formatNumericDate = (iso: string, locale: Locale): string =>
  formatDate(iso, locale, iso);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatMonthTitle(month: string, locale: Locale): string {
  return capitalize(formatMonth(month, locale));
}

/** One line of text: no line breaks and, for WhatsApp, no stray bold/italic markers. */
function clean(text: string, whatsapp: boolean): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return whatsapp ? flat.replace(/[*_~`]/g, "") : flat;
}

const total = (items: readonly SummaryItem[]) =>
  items.reduce((a, i) => a + i.amountCents, 0);

/** Monthly commitments (period + older ones) grouped by competence month, each with its subtotal. */
function monthlySections(items: SummaryItem[]): MonthSection[] {
  const by = new Map<string, SummaryItem[]>();
  for (const i of items) {
    const m = monthOf(i.dueDate);
    if (m) by.set(m, [...(by.get(m) ?? []), i]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, xs]) => ({ month, items: xs, subtotalCents: total(xs) }));
}

/**
 * Pure formatter; its output is exactly what the preview shows and what is copied. No greeting, no
 * collection message. Plain text uses "- " bullets; WhatsApp uses "•" and *bold* titles/totals.
 * A partial summary (some obligation unproven) opens with a warning and never uses "total" labels.
 */
export function formatDebtSummary(
  summary: DebtSummary,
  locale: Locale,
  format: SummaryFormat,
): string {
  const wa = format === "whatsapp";
  const t = (k: MessageKey) => translate(locale, k);
  const money = (c: number) => formatCents(c, locale).replace(/\u00a0/g, " ");
  const bold = (s: string) => (wa ? `*${clean(s, true)}*` : clean(s, false));
  const bullet = wa ? "•" : "-";
  const partial = summary.kind === "partial";
  const labeled = (label: string, cents: number) =>
    bold(`${label} ${money(cents)}`);

  const line = (i: SummaryItem): string => {
    const details: string[] = [];
    if (i.number !== null)
      details.push(`${t("copy.out.installment")} ${i.number}`);
    // A monthly commitment has no due day: its stored date is only a technical cut-off.
    if (i.dueDate && i.dueKind !== "monthly") {
      const key =
        i.dueKind === "approximate" ? "copy.out.dueApprox" : "copy.out.due";
      details.push(`${t(key)} ${formatNumericDate(i.dueDate, locale)}`);
    }
    const name = clean(i.description ?? t("copy.out.noDescription"), wa);
    return `${bullet} ${name} — ${money(i.amountCents)}${
      details.length ? ` (${details.join(", ")})` : ""
    }`;
  };

  const blocks: string[] = [];
  if (partial) blocks.push(t("copy.out.partialHead"));
  blocks.push(bold(summary.personName ?? t("ev.unknownPerson")));
  const { period } = summary;
  const periodLabel =
    period.kind === "all"
      ? t("copy.out.p.all")
      : period.kind === "next"
        ? `${t("copy.out.p.next")} ${formatMonthTitle(summary.start, locale)}`
        : period.kind === "thisMonth"
          ? `${t("copy.out.p.this")} (${formatMonthTitle(summary.start, locale)})`
          : formatMonthTitle(period.month, locale);
  blocks.push(`${t("copy.out.period")}: ${periodLabel}`);

  const section = (
    title: string,
    items: SummaryItem[],
    subtotalLabel?: string,
  ) => {
    if (items.length === 0) return;
    const rows = [bold(title), ...items.map(line)];
    if (subtotalLabel) rows.push(`${subtotalLabel}: ${money(total(items))}`);
    blocks.push(rows.join("\n"));
  };
  const multiMonth = summary.months.length > 1;
  const emitMonths = () => {
    for (const m of summary.months)
      section(
        formatMonthTitle(m.month, locale),
        m.items,
        multiMonth ? t("copy.out.subtotal") : undefined,
      );
  };

  const emitMonthly = (sections: MonthSection[]) => {
    for (const m of sections)
      section(
        `${t("copy.out.monthly")} — ${formatMonthTitle(m.month, locale)}`,
        m.items,
        t("copy.out.monthlySub"),
      );
  };
  const hasMonthly = summary.monthlyCents > 0;
  /** Names exactly the components included, so the combined total is unambiguous. */
  const combinedLabel = () => {
    const parts: string[] = [];
    if (summary.confirmedCents > 0) parts.push(t("copy.out.c.confirmed"));
    if (summary.estimatedCents > 0) parts.push(t("copy.out.c.estimated"));
    parts.push(t("copy.out.c.monthly"));
    if (summary.includeOthers && summary.othersCents > 0)
      parts.push(t("copy.out.c.others"));
    return `${t(partial ? "copy.out.partialCombined" : "copy.out.combinedOf")} (${parts.join(" + ")})`;
  };

  if (period.kind === "all") {
    section(
      t("copy.out.overdue"),
      summary.others.overdue,
      t("copy.out.subtotal"),
    );
    emitMonths();
    const approx = [...summary.estimated, ...summary.others.approximate].sort(
      (a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
    );
    section(t("copy.out.estimated"), approx, t("copy.out.estimatedSub"));
    emitMonthly(
      monthlySections([
        ...summary.monthly.flatMap((m) => m.items),
        ...summary.others.monthly,
      ]),
    );
    section(
      t("copy.out.undated"),
      summary.others.undated,
      t("copy.out.subtotal"),
    );
    blocks.push(
      labeled(
        t(partial ? "copy.out.partialAll" : "copy.out.allTotal"),
        summary.combinedCents,
      ),
    );
    return blocks.join("\n\n");
  }

  emitMonths();
  section(
    t("copy.out.estimated"),
    summary.estimated,
    t("copy.out.estimatedSub"),
  );
  emitMonthly(summary.monthly);
  if (!(hasMonthly && summary.confirmedCents === 0))
    blocks.push(
      labeled(
        t(partial ? "copy.out.partialConfirmed" : "copy.out.confirmedTotal"),
        summary.confirmedCents,
      ),
    );
  if (summary.includeOthers && summary.othersCents > 0) {
    const o = summary.others;
    blocks.push(bold(t("copy.out.others")));
    section(t("copy.out.overdueOther"), o.overdue);
    section(t("copy.out.approxOld"), o.approximate);
    section(t("copy.out.monthlyOld"), o.monthly);
    section(t("copy.out.undated"), o.undated);
    blocks.push(`${t("copy.out.othersSub")}: ${money(summary.othersCents)}`);
    blocks.push(
      hasMonthly
        ? bold(`${combinedLabel()} ${money(summary.combinedCents)}`)
        : labeled(
            t(
              partial
                ? "copy.out.partialCombined"
                : summary.estimatedCents > 0
                  ? "copy.out.combinedEst"
                  : "copy.out.combined",
            ),
            summary.combinedCents,
          ),
    );
  } else if (
    hasMonthly &&
    (summary.confirmedCents > 0 || summary.estimatedCents > 0)
  ) {
    blocks.push(bold(`${combinedLabel()} ${money(summary.combinedCents)}`));
  }
  return blocks.join("\n\n");
}
