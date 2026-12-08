import type { Locale, MessageKey } from "../../../shared/i18n/messages";
import { translate } from "../../../shared/i18n/messages";
import { formatCents } from "../../../shared/ui/CurrencyText";
import { formatMonth } from "../../dashboard/lib/month";
import type { DebtSummary, SummaryItem } from "./debt-summary-types";

export type SummaryFormat = "plain" | "whatsapp";

/** PT-BR DD/MM/YYYY, EN YYYY-MM-DD. */
export function formatNumericDate(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split("-");
  return locale === "en" ? iso : `${d}/${m}/${y}`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatMonthTitle(month: string, locale: Locale): string {
  return capitalize(formatMonth(month, locale));
}

/** One line of text: no line breaks and, for WhatsApp, no stray bold/italic markers. */
function clean(text: string, whatsapp: boolean): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return whatsapp ? flat.replace(/[*_~`]/g, "") : flat;
}

/**
 * Pure formatter. Contains only what is shown in the preview: no greeting, no collection
 * message. Plain text uses "- " bullets; WhatsApp uses "•" and *bold* titles and totals.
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

  const line = (i: SummaryItem): string => {
    const details: string[] = [];
    if (i.number !== null)
      details.push(`${t("copy.out.installment")} ${i.number}`);
    if (i.dueDate) {
      const key =
        i.dueKind === "approximate" ? "copy.out.dueApprox" : "copy.out.due";
      details.push(`${t(key)} ${formatNumericDate(i.dueDate, locale)}`);
    }
    const name = clean(i.description ?? t("copy.out.noDescription"), wa);
    return `${bullet} ${name} — ${money(i.amountCents)}${
      details.length ? ` (${details.join(", ")})` : ""
    }`;
  };

  const blocks: string[] = [bold(summary.personName ?? t("ev.unknownPerson"))];
  const section = (title: string, items: SummaryItem[], subtotal?: number) => {
    if (items.length === 0) return;
    const rows = [bold(title), ...items.map(line)];
    if (subtotal !== undefined)
      rows.push(`${t("copy.out.subtotal")}: ${money(subtotal)}`);
    blocks.push(rows.join("\n"));
  };
  const multi =
    summary.months.length > 1 ||
    (summary.months.length > 0 &&
      summary.overdue.length +
        summary.approximate.length +
        summary.undated.length >
        0);

  section(
    t("copy.out.overdue"),
    summary.overdue,
    multi ? summary.overdue.reduce((a, i) => a + i.amountCents, 0) : undefined,
  );
  for (const m of summary.months)
    section(
      formatMonthTitle(m.month, locale),
      m.items,
      multi ? m.subtotalCents : undefined,
    );
  section(t("copy.out.approx"), summary.approximate);
  section(t("copy.out.undated"), summary.undated);

  blocks.push(bold(`${t("copy.out.total")} ${money(summary.totalCents)}`));
  if (summary.incomplete) blocks.push(t("copy.out.partial"));
  return blocks.join("\n\n");
}
