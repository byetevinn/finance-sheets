import { useMemo, useState } from "react";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { SelectField } from "../../../shared/ui/SelectField";
import { Choice } from "../../../shared/copy/CopyChoice";
import { CopyFooter, CopyStatus } from "../../../shared/copy/CopyActionBar";
import { CopyPreview } from "../../../shared/copy/CopyPreview";
import {
  formatMonthTitle,
  type SummaryFormat,
} from "../../../shared/copy/copy-format";
import { useCopyFlow } from "../../../shared/copy/use-copy-flow";
import {
  buildHistoryCopy,
  historyMonths,
  type HistoryPeriod,
} from "./history-copy";
import { composeHistory, type HistoryDetail } from "./history-text";

/**
 * #129: shareable individual history. Period = whole history or an inclusive competence range;
 * detail = summary / detailed / complete. Anything unproven blocks the copy and says why.
 */
export function HistoryPanel({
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
  const months = useMemo(
    () => historyMonths(snapshot, personId),
    [snapshot, personId],
  );
  const [custom, setCustom] = useState(false);
  const [from, setFrom] = useState(months[0] ?? today.slice(0, 7));
  const [to, setTo] = useState(months.at(-1) ?? today.slice(0, 7));
  const [detail, setDetail] = useState<HistoryDetail>("detailed");
  const [format, setFormat] = useState<SummaryFormat>("whatsapp");
  // An inverted range is read as the same two months in order, never as an empty/invalid period.
  const lo = from <= to ? from : to;
  const hi = from <= to ? to : from;
  const history = useMemo(() => {
    const period: HistoryPeriod = custom
      ? { kind: "range", from: lo, to: hi }
      : { kind: "all" };
    return buildHistoryCopy(snapshot, personId, period, today);
  }, [snapshot, personId, custom, lo, hi, today]);
  const text = history.copyable
    ? composeHistory(history, locale, format, detail, today)
    : "";
  const flow = useCopyFlow({
    text,
    copyable: history.copyable,
    blocked: false,
    scope: `h|${personId}|${custom}|${from}|${to}|${detail}|${format}`,
    onClose,
  });
  const options = [...new Set([...months, from, to])].sort().map((m) => ({
    value: m,
    label: formatMonthTitle(m, locale),
  }));
  return (
    <div className="grid gap-4">
      <Choice<"all" | "range">
        legend={t("copy.period")}
        name="pcopy-h-period"
        value={custom ? "range" : "all"}
        onChange={(v) => setCustom(v === "range")}
        options={[
          { id: "all", label: t("pcopy.h.p.all") },
          { id: "range", label: t("pcopy.h.p.range") },
        ]}
      />
      {custom && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label={t("pcopy.h.from")}
            value={from}
            onChange={setFrom}
            className="w-full"
            options={options}
          />
          <SelectField
            label={t("pcopy.h.to")}
            value={to}
            onChange={setTo}
            className="w-full"
            options={options}
          />
        </div>
      )}
      <Choice<HistoryDetail>
        legend={t("pcopy.detail")}
        name="pcopy-h-detail"
        value={detail}
        onChange={setDetail}
        columns="sm:grid-cols-3"
        options={[
          { id: "summary", label: t("pcopy.detail.summary") },
          { id: "detailed", label: t("pcopy.detail.detailed") },
          { id: "complete", label: t("pcopy.detail.complete") },
        ]}
      />
      <Choice<SummaryFormat>
        legend={t("copy.format")}
        name="pcopy-h-format"
        value={format}
        onChange={setFormat}
        options={[
          { id: "whatsapp", label: t("copy.format.whatsapp") },
          { id: "plain", label: t("copy.format.plain") },
        ]}
      />
      {history.warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-lg bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
        >
          <p className="m-0 font-semibold">{t("pcopy.h.blockedTitle")}</p>
          <ul className="m-0 pl-5">
            {history.warnings.map((w) => (
              <li key={w}>{t(`pcopy.h.warn.${w}`)}</li>
            ))}
          </ul>
        </div>
      )}
      {history.warnings.length === 0 && !history.copyable && (
        <p role="note" className="m-0 text-sm text-[var(--color-muted)]">
          {t("pcopy.h.empty")}
        </p>
      )}
      {history.copyable && (
        <CopyPreview text={text} format={format} copyable area={flow.area} />
      )}
      <CopyStatus status={flow.status} />
      {history.copyable && <CopyFooter flow={flow} onClose={onClose} />}
    </div>
  );
}
