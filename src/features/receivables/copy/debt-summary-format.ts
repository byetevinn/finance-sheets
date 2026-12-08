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

const total = (items: readonly SummaryItem[]) =>
  items.reduce((a, i) => a + i.amountCents, 0);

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
    section(t("copy.out.undated"), o.undated);
    blocks.push(`${t("copy.out.othersSub")}: ${money(summary.othersCents)}`);
    blocks.push(
      labeled(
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
  }
  return blocks.join("\n\n");
}
