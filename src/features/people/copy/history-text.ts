import type { Locale } from "../../../shared/i18n/messages";
import {
  formatMonthTitle,
  formatNumericDate,
  type SummaryFormat,
} from "../../../shared/copy/copy-format";
import { textKit } from "../../../shared/copy/text-kit";
import type { HistoryCopy, HistoryMovement } from "./history-copy";

export type HistoryDetail = "summary" | "detailed" | "complete";

/**
 * Pure formatter of the individual history; output = preview = clipboard. Dates are shown only
 * when real; competence and undated movements are labelled as such. The current balance is a
 * labelled position at `today`, separate from the period movements. Callers pass only a proven,
 * copyable history.
 */
export function composeHistory(
  h: HistoryCopy,
  locale: Locale,
  format: SummaryFormat,
  detail: HistoryDetail,
  today: string,
): string {
  const { t, money, clean, bold, bullet } = textKit(locale, format);
  const name = (d: string | null) => clean(d ?? t("copy.out.noDescription"));
  const when = (x: HistoryMovement) =>
    x.basis === "date"
      ? formatNumericDate(x.date as string, locale)
      : x.basis === "competence"
        ? `${t("pcopy.h.competence")} ${formatMonthTitle(x.referenceMonth as string, locale)}`
        : t("pcopy.h.noDate");
  const periodLabel =
    h.period.kind === "all"
      ? t("pcopy.h.p.all")
      : `${formatMonthTitle(h.period.from, locale)} – ${formatMonthTitle(h.period.to, locale)}`;
  const count = (dir: "received" | "paid") =>
    h.movements.filter((x) => x.direction === dir).length;
  const blocks = [
    bold(`${t("pcopy.h.title")} — ${h.personName ?? t("ev.unknownPerson")}`),
    `${t("copy.out.period")}: ${periodLabel} · ${t("copy.out.ref")} ${formatNumericDate(today, locale)}`,
  ];
  const totals: string[] = [];
  if (h.receivedCents !== null && count("received") + h.obligations.length > 0)
    totals.push(
      `${t("pcopy.h.totalReceived")}: ${money(h.receivedCents)} (${count("received")})`,
    );
  if (h.paidCents !== null && h.obligations.some((o) => o.direction === "paid"))
    totals.push(
      `${t("pcopy.h.totalPaid")}: ${money(h.paidCents)} (${count("paid")})`,
    );
  totals.push(`${t("pcopy.h.settled")}: ${h.settledCount}`);
  blocks.push(totals.join("\n"));
  if (h.undatedOutside > 0)
    blocks.push(`${t("pcopy.h.undatedOutside")}: ${h.undatedOutside}`);

  if (detail !== "summary") {
    const lines = h.obligations.map((o) => {
      const parts = [
        o.originalCents !== null &&
          `${t("pcopy.h.original")} ${money(o.originalCents)}`,
        o.adjustmentCents !== null &&
          o.adjustmentCents !== 0 &&
          `${t("pcopy.h.adjust")} ${money(o.adjustmentCents)}`,
        o.settledCents !== null &&
          `${t(o.direction === "received" ? "pcopy.h.received" : "pcopy.h.paid")} ${money(o.settledCents)}`,
        o.balanceCents !== null &&
          `${t("pcopy.h.balance")} ${money(o.balanceCents)}`,
        o.settled && t("pcopy.h.settledFlag"),
      ].filter(Boolean);
      const head = `${bullet} ${name(o.description)} (${t(o.direction === "received" ? "pcopy.h.dirReceived" : "pcopy.h.dirPaid")}): ${parts.join(" · ")}`;
      if (detail !== "complete") return head;
      const extra = [
        o.plan
          ? `  ${bullet} ${t("pcopy.h.plan")}: ${o.plan.paid}/${o.plan.total} ${t("copy.out.paidInst")}${o.plan.partial > 0 ? `, ${o.plan.partial} ${t("copy.out.partialInst")}` : ""}`
          : null,
        o.supersededVersions > 0
          ? `  ${bullet} ${t("pcopy.h.superseded")}: ${o.supersededVersions}`
          : null,
      ].filter((x): x is string => x !== null);
      return [head, ...extra].join("\n");
    });
    if (lines.length)
      blocks.push([bold(t("pcopy.h.obligations")), ...lines].join("\n"));
    blocks.push(t("pcopy.h.balanceNote"));
    if (detail === "complete" && h.events.length)
      blocks.push(
        [
          bold(t("pcopy.h.events")),
          ...h.events.map((e) => {
            const date = e.date
              ? `${formatNumericDate(e.date, locale)} — `
              : `${t("pcopy.h.noDate")} — `;
            const who = `${name(e.title)}${e.scope === "group" ? ` (${t("pcopy.h.group")})` : ""}`;
            const what =
              e.kind === "agreement"
                ? `${t("pcopy.h.agreement")}${e.version !== null ? ` ${t("pcopy.h.version")} ${e.version}` : ""}${e.modality ? ` (${clean(e.modality)})` : ""}${e.date ? `, ${t("pcopy.h.since")} ${formatNumericDate(e.date, locale)}` : ""}${e.installmentCount !== null ? `, ${e.installmentCount} ${t("copy.out.installments")}` : ""}${e.status ? ` — ${clean(e.status)}` : ""}`
                : `${t("pcopy.h.record")}: ${clean(e.recordKind ?? "—")}`;
            return `${bullet} ${e.kind === "agreement" ? "" : date}${what} — ${who}`;
          }),
        ].join("\n"),
      );
    if (h.movements.length)
      blocks.push(
        [
          bold(t("pcopy.h.movements")),
          ...h.movements.map(
            (x) =>
              `${bullet} ${when(x)} — ${t(x.direction === "received" ? "pcopy.h.mReceived" : "pcopy.h.mPaid")} ${money(x.amountCents)} — ${name(x.description)}`,
          ),
        ].join("\n"),
      );
  }
  return blocks.join("\n\n");
}
