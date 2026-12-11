import { useMemo, useState } from "react";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { CurrencyText } from "../../../shared/ui/CurrencyText";
import { Choice, Toggle } from "../../../shared/copy/CopyChoice";
import { CopyFooter, CopyStatus } from "../../../shared/copy/CopyActionBar";
import { MonthSelect } from "../../../shared/copy/MonthSelect";
import { CopyPreview } from "../../../shared/copy/CopyPreview";
import { summaryMonths } from "../../receivables/copy/debt-summary-model";
import type { SummaryFormat } from "../../../shared/copy/copy-format";
import type { SummaryPeriod } from "../../receivables/copy/debt-summary-types";
import { useCopyFlow } from "../../../shared/copy/use-copy-flow";
import { buildBilateralSummary, type BilateralSide } from "./bilateral-summary";
import { composeBilateral, type BilateralDetail } from "./bilateral-text";

const PERIODS: { id: SummaryPeriod["kind"]; key: MessageKey }[] = [
  { id: "thisMonth", key: "copy.period.thisMonth" },
  { id: "month", key: "copy.period.month" },
  { id: "next", key: "copy.period.next" },
  { id: "all", key: "copy.period.all" },
];

function SideLine({ label, side }: { label: string; side: BilateralSide }) {
  const t = useT();
  const locale = useLocale();
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="text-[var(--color-muted)]">{label}</span>
      {side.totalCents !== null ? (
        <strong className="tabular-nums">
          <CurrencyText cents={side.totalCents} locale={locale} />
        </strong>
      ) : (
        <span role="alert" className="text-[var(--color-warning)]">
          {t(
            `pcopy.b.side.${side.status === "ok" ? "incomplete" : side.status}`,
          )}
        </span>
      )}
    </li>
  );
}

/**
 * #149: bilateral open-obligation summary. One period cut feeds both directions; the net is
 * informational (receivable − payable) and exists only when both sides are proven.
 */
export function BilateralPanel({
  snapshot,
  personId,
  today,
  onClose,
}: {
  snapshot: SnapshotView;
  personId: string;
  today: string;
  onClose?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [kind, setKind] = useState<SummaryPeriod["kind"]>("thisMonth");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [others, setOthers] = useState(false);
  const [detail, setDetail] = useState<BilateralDetail>("detailed");
  const [format, setFormat] = useState<SummaryFormat>("whatsapp");
  const months = useMemo(
    () => summaryMonths(snapshot, personId, today),
    [snapshot, personId, today],
  );
  const summary = useMemo(
    () =>
      buildBilateralSummary(
        snapshot,
        personId,
        kind === "month" ? { kind, month } : { kind },
        today,
        others,
      ),
    [snapshot, personId, kind, month, today, others],
  );
  const text = summary.copyable
    ? composeBilateral(summary, locale, format, detail, today)
    : "";
  const flow = useCopyFlow({
    text,
    copyable: summary.copyable,
    blocked: false,
    scope: `b|${personId}|${kind}|${month}|${others}|${detail}|${format}`,
    onClose,
  });
  return (
    <div className="grid gap-4">
      <Choice
        legend={t("copy.period")}
        name="pcopy-b-period"
        value={kind}
        onChange={setKind}
        options={PERIODS.map((x) => ({ id: x.id, label: t(x.key) }))}
      />
      {kind === "month" && (
        <MonthSelect
          month={month}
          months={months}
          locale={locale}
          onChange={setMonth}
        />
      )}
      {kind !== "all" && (
        <Toggle
          label={t("copy.includeOthers")}
          help={t("copy.includeOthersHelp")}
          checked={others}
          onChange={setOthers}
        />
      )}
      <Choice<BilateralDetail>
        legend={t("pcopy.detail")}
        name="pcopy-b-detail"
        value={detail}
        onChange={setDetail}
        options={[
          { id: "concise", label: t("pcopy.detail.summary") },
          { id: "detailed", label: t("pcopy.detail.detailed") },
        ]}
      />
      <Choice<SummaryFormat>
        legend={t("copy.format")}
        name="pcopy-b-format"
        value={format}
        onChange={setFormat}
        options={[
          { id: "whatsapp", label: t("copy.format.whatsapp") },
          { id: "plain", label: t("copy.format.plain") },
        ]}
      />
      <ul className="m-0 grid list-none gap-1 rounded-lg bg-[var(--color-surface-2)] p-3 text-sm">
        <SideLine label={t("pcopy.b.totalReceive")} side={summary.receive} />
        <SideLine label={t("pcopy.b.totalPay")} side={summary.pay} />
        <li className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-1">
          <span className="font-semibold">{t("pcopy.b.net")}</span>
          {summary.netCents === null ? (
            <span className="text-[var(--color-warning)]">—</span>
          ) : (
            <strong className="tabular-nums">
              <CurrencyText cents={summary.netCents} locale={locale} />
            </strong>
          )}
        </li>
      </ul>
      {summary.netCents === null && (
        <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
          {t("pcopy.b.netUnknown")}
        </p>
      )}
      {summary.empty && (
        <p role="note" className="m-0 text-sm text-[var(--color-muted)]">
          {t("pcopy.b.empty")}
        </p>
      )}
      {summary.copyable && (
        <CopyPreview text={text} format={format} copyable area={flow.area} />
      )}
      <CopyStatus status={flow.status} />
      {summary.copyable && <CopyFooter flow={flow} onClose={onClose} />}
    </div>
  );
}
