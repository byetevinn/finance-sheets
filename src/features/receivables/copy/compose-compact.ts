import type { Locale, MessageKey } from "../../../shared/i18n/messages";
import { translate } from "../../../shared/i18n/messages";
import { formatCents } from "../../../shared/ui/CurrencyText";
import { formatNumericDate, formatMonthTitle } from "./debt-summary-format";
import type { CopyOptions } from "./copy-options";
import type { PlanProgress } from "./plan-progress";
import type { DebtSummary, SummaryItem } from "./debt-summary-types";

type Nature = "overdue" | "confirmed" | "estimated" | "monthly" | "undated";
const ORDER: Nature[] = [
  "overdue",
  "confirmed",
  "estimated",
  "monthly",
  "undated",
];
const HEADING: Record<Nature, MessageKey> = {
  overdue: "copy.out.overdue",
  confirmed: "copy.out.h.confirmed",
  estimated: "copy.out.estimated",
  monthly: "copy.out.monthly",
  undated: "copy.out.undated",
};
const TAG: Record<Nature, MessageKey> = {
  overdue: "copy.out.c.overdue",
  confirmed: "copy.out.c.confirmed",
  estimated: "copy.out.c.estimated",
  monthly: "copy.out.c.monthly",
  undated: "copy.out.c.undated",
};

interface Entry {
  item: SummaryItem;
  nature: Nature;
  month: string | null;
}

export interface ComposeInput {
  summary: DebtSummary;
  locale: Locale;
  options: CopyOptions;
  /** Verified plan progress by debt id; null/absent = not provable (never guessed). */
  plans: ReadonlyMap<string, PlanProgress | null>;
  today: string;
}

const sum = (xs: readonly { amountCents: number }[]) =>
  xs.reduce((a, x) => a + x.amountCents, 0);

function entriesOf(s: DebtSummary): Entry[] {
  const out: Entry[] = [];
  const add = (items: SummaryItem[], nature: Nature, month: string | null) =>
    items.forEach((item) => out.push({ item, nature, month }));
  add(s.others.overdue, "overdue", null);
  for (const m of s.months) add(m.items, "confirmed", m.month);
  add([...s.estimated, ...s.others.approximate], "estimated", null);
  for (const m of s.monthly) add(m.items, "monthly", m.month);
  add(s.others.monthly, "monthly", null);
  add(s.others.undated, "undated", null);
  return out;
}

/**
 * Compact generator (concise/detailed, by debt/month/situation). Reads the same proven
 * `DebtSummary` as the original generator: it only re-groups and re-words amounts, never
 * recomputes or estimates them, so totals reconcile in centavos with the model.
 */
export function composeCompact(input: ComposeInput): string {
  const { summary, locale, options, plans, today } = input;
  const wa = options.format === "whatsapp";
  const emoji = (e: string) => (wa && options.emojis ? `${e} ` : "");
  const t = (k: MessageKey) => translate(locale, k);
  const money = (c: number) => formatCents(c, locale).replace(/\u00a0/g, " ");
  const clean = (s: string) => {
    const flat = s.replace(/\s+/g, " ").trim();
    return wa ? flat.replace(/[*_~`]/g, "") : flat;
  };
  const bold = (s: string) => (wa ? `*${clean(s)}*` : clean(s));
  const bullet = wa ? "•" : "-";
  const partial = summary.kind === "partial";
  const entries = entriesOf(summary);

  /** Installment text for one debt, proven "n/total" only when the plan is proven. */
  const installmentText = (
    a: SummaryItem,
    b: SummaryItem | null,
    plan: PlanProgress | null,
  ): string => {
    const n = a.planNumber ?? null;
    const numA = n !== null && plan ? `${n}/${plan.total}` : a.number;
    if (numA === null || numA === undefined) return "";
    if (!b || b.planNumber == null)
      return `${t("copy.out.installment")} ${numA}`;
    const range = plan
      ? `${n}–${b.planNumber}/${plan.total}`
      : `${a.number}–${b.number}`;
    return `${t("copy.out.installments")} ${range}`;
  };

  /** Consecutive installments with the same amount and nature are one run; different amounts never merge. */
  const runs = (list: Entry[]): Entry[][] => {
    const sorted = [...list].sort(
      (x, y) =>
        (x.item.planNumber ?? 0) - (y.item.planNumber ?? 0) ||
        (x.item.dueDate ?? "9999").localeCompare(y.item.dueDate ?? "9999"),
    );
    const out: Entry[][] = [];
    for (const e of sorted) {
      const last = out[out.length - 1]?.at(-1);
      const run = out[out.length - 1];
      if (
        last &&
        run &&
        last.nature === e.nature &&
        last.item.amountCents === e.item.amountCents &&
        last.item.dueKind === e.item.dueKind &&
        last.item.planNumber != null &&
        e.item.planNumber === last.item.planNumber + 1
      )
        run.push(e);
      else out.push([e]);
    }
    return out;
  };

  const dueText = (items: SummaryItem[]): string => {
    const dated = items
      .filter((i) => i.dueDate && i.dueKind !== "monthly")
      .sort((x, y) => (x.dueDate as string).localeCompare(y.dueDate as string));
    if (dated.length === 0) return "";
    const first = dated[0];
    const date = formatNumericDate(first.dueDate as string, locale);
    if (dated.length > 1) return `${t("copy.out.dueFrom")} ${date}`;
    return `${t(first.dueKind === "approximate" ? "copy.out.dueApprox" : "copy.out.due")} ${date}`;
  };

  const progressText = (plan: PlanProgress | null): string => {
    if (!plan) return "";
    const parts = [
      `${plan.paid} ${t("copy.out.of")} ${plan.total} ${t("copy.out.paidInst")}`,
    ];
    if (plan.partial > 0)
      parts.push(`${plan.partial} ${t("copy.out.partialInst")}`);
    parts.push(
      `${t("copy.out.amountPaid")} ${money(plan.paidCents)} ${t("copy.out.of")} ${money(plan.originalCents)}`,
    );
    return parts.join(", ");
  };

  /** One debt (optionally limited to one nature): concise = a single line. */
  const debtBlock = (list: Entry[], tagNature: boolean): string[] => {
    const first = list[0].item;
    const plan = plans.get(first.debtId) ?? null;
    const name = clean(first.description ?? t("copy.out.noDescription"));
    const total = money(sum(list.map((e) => e.item)));
    const segments = runs(list).map((run) => {
      const a = run[0].item;
      const b = run.length > 1 ? run[run.length - 1].item : null;
      const rest: string[] = [];
      const inst = installmentText(a, b, plan);
      if (inst) rest.push(inst);
      if (run.length > 1)
        rest.push(`${money(a.amountCents)} ${t("copy.out.each")}`);
      const tag =
        tagNature || run[0].nature !== "confirmed" ? t(TAG[run[0].nature]) : "";
      // "confirmado, parcela 4/8": the nature tag is its own comma-separated item.
      const bits = [tag, rest.join(" ")].filter(Boolean);
      return { bits, run };
    });
    if (options.detail === "detailed") {
      const rows = [`${bullet} ${name} — ${total}`];
      for (const sg of segments)
        for (const e of sg.run) {
          const due = options.showDue ? dueText([e.item]) : "";
          const inst = installmentText(e.item, null, plan);
          const details = [t(TAG[e.nature]), inst, due].filter(Boolean);
          rows.push(`  - ${money(e.item.amountCents)} (${details.join(", ")})`);
        }
      if (options.showProgress && plan) rows.push(`  - ${progressText(plan)}`);
      return rows;
    }
    const details: string[] = [];
    if (segments.length > 3)
      details.push(`${list.length} ${t("copy.out.installments")}`);
    else
      for (const sg of segments)
        if (sg.bits.length) details.push(sg.bits.join(", "));
    const due = options.showDue ? dueText(list.map((e) => e.item)) : "";
    if (due) details.push(due);
    if (options.showProgress) {
      const p = progressText(plan);
      if (p) details.push(p);
    }
    return [
      `${bullet} ${name} — ${total}${details.length ? ` (${details.join("; ")})` : ""}`,
    ];
  };

  const byDebt = (list: Entry[]): Entry[][] => {
    const map = new Map<string, Entry[]>();
    for (const e of list)
      map.set(e.item.debtId, [...(map.get(e.item.debtId) ?? []), e]);
    return [...map.values()].sort((a, b) =>
      (a[0].item.description ?? "").localeCompare(b[0].item.description ?? ""),
    );
  };
  const lines = (list: Entry[], tag: boolean) =>
    byDebt(list).flatMap((g) => debtBlock(g, tag));

  const blocks: string[] = [];
  if (partial) blocks.push(t("copy.out.partialHead"));

  // Title: short and use-oriented; no greeting or automatic collection wording.
  const { period } = summary;
  const name = clean(summary.personName ?? t("ev.unknownPerson"));
  const monthTitle = formatMonthTitle(summary.start, locale);
  const title =
    period.kind === "all"
      ? t("copy.out.t.all")
      : period.kind === "next"
        ? t("copy.out.t.next")
        : period.kind === "thisMonth"
          ? t("copy.out.t.month")
          : monthTitle;
  const sub =
    period.kind === "all" || period.kind === "next"
      ? `${name} — ${t("copy.out.ref")} ${formatNumericDate(today, locale)}`
      : `${name} — ${monthTitle}`;
  blocks.push(`${bold(`${emoji("📌")}${title}`)}\n${sub}`);

  const present = ORDER.filter((n) => entries.some((e) => e.nature === n));
  const section = (heading: string, list: Entry[], subtotal: boolean) => {
    const rows = [bold(heading), ...lines(list, false)];
    if (subtotal)
      rows.push(
        `${t("copy.out.subtotal")}: ${money(sum(list.map((e) => e.item)))}`,
      );
    blocks.push(rows.join("\n"));
  };
  if (options.group === "debt") {
    blocks.push(lines(entries, present.length > 1).join("\n"));
  } else if (options.group === "status") {
    for (const n of present)
      section(
        `${n === "overdue" ? emoji("⚠️") : ""}${t(HEADING[n])}`,
        entries.filter((e) => e.nature === n),
        present.length > 1,
      );
  } else {
    // By competence month: confirmed and monthly by month; the others by situation.
    const months = [
      ...new Set(
        entries
          .filter(
            (e) =>
              e.month && (e.nature === "confirmed" || e.nature === "monthly"),
          )
          .map((e) => e.month as string),
      ),
    ].sort();
    const many =
      months.length +
        present.filter((n) => !["confirmed", "monthly"].includes(n)).length >
      1;
    for (const m of months)
      for (const n of ["confirmed", "monthly"] as Nature[]) {
        const list = entries.filter((e) => e.month === m && e.nature === n);
        if (list.length)
          section(
            n === "monthly"
              ? `${t("copy.out.monthly")} — ${formatMonthTitle(m, locale)}`
              : formatMonthTitle(m, locale),
            list,
            many,
          );
      }
    for (const n of present.filter(
      (x) => !["confirmed", "monthly"].includes(x),
    ))
      section(
        `${n === "overdue" ? emoji("⚠️") : ""}${t(HEADING[n])}`,
        entries.filter((e) => e.nature === n),
        many,
      );
  }

  // Total: named by the natures it contains; never called "month total".
  const only = present.length === 1 ? present[0] : null;
  let label: string;
  if (period.kind === "all")
    label = t(partial ? "copy.out.partialAll" : "copy.out.allTotal");
  else if (only === "confirmed")
    label = t(
      partial ? "copy.out.partialConfirmed" : "copy.out.confirmedTotal",
    );
  else
    label = `${t(partial ? "copy.out.partialCombined" : "copy.out.combinedOf")} (${present
      .map((n) => t(TAG[n]))
      .join(" + ")})`;
  blocks.push(bold(`${emoji("💰")}${label} ${money(summary.combinedCents)}`));
  return blocks.join("\n\n");
}
