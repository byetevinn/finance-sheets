import { useMemo, useRef, useState } from "react";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../../shared/privacy/privacy-context";
import { Button } from "../../../shared/ui/Button";
import { Copy } from "../../../shared/ui/icons";
import { copyText, type CopyResult } from "./copy-clipboard";
import {
  formatDebtSummary,
  formatMonthTitle,
  type SummaryFormat,
} from "./debt-summary-format";
import { buildDebtSummary, summaryMonths } from "./debt-summary-model";
import type { SummaryPeriod } from "./debt-summary-types";

const PERIODS: { kind: SummaryPeriod["kind"]; key: MessageKey }[] = [
  { kind: "thisMonth", key: "copy.period.thisMonth" },
  { kind: "month", key: "copy.period.month" },
  { kind: "next", key: "copy.period.next" },
  { kind: "all", key: "copy.period.all" },
];
const FORMATS: { id: SummaryFormat; key: MessageKey }[] = [
  { id: "plain", key: "copy.format.plain" },
  { id: "whatsapp", key: "copy.format.whatsapp" },
];
/** Cheap non-cryptographic digest: ties the success message to the exact text without keeping it. */
const checksum = (s: string) =>
  [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, s.length);

const OPTION =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-border)] px-3 text-sm has-[:checked]:border-[var(--color-primary)] has-[:checked]:bg-[var(--color-surface)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2";

function Choice<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-semibold">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.id} className={OPTION}>
            <input
              type="radio"
              name={name}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Period/format picker + preview + explicit copy. The summary text is derived on render and never
 * stored, cached or logged; while values or identification are hidden nothing is generated.
 */
export function CopySummaryContent({
  snapshot,
  personId,
  today,
}: {
  snapshot: SnapshotView;
  personId: string;
  today: string;
}) {
  const t = useT();
  const locale = useLocale();
  const blocked = usePrivacy().hidden || usePersonalPrivacy().hidden;
  const [kind, setKind] = useState<SummaryPeriod["kind"]>("thisMonth");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [format, setFormat] = useState<SummaryFormat>("plain");
  const [others, setOthers] = useState(false);
  const [done, setDone] = useState<{ key: string; result: CopyResult } | null>(
    null,
  );
  const area = useRef<HTMLTextAreaElement>(null);

  const months = useMemo(
    () => (blocked ? [] : summaryMonths(snapshot, personId, today)),
    [blocked, snapshot, personId, today],
  );
  const summary = useMemo(
    () =>
      blocked
        ? null
        : buildDebtSummary(
            snapshot,
            personId,
            kind === "month" ? { kind, month } : { kind },
            today,
            others,
          ),
    [blocked, snapshot, personId, kind, month, today, others],
  );
  const showText = summary?.kind === "ok" || summary?.kind === "partial";
  const text =
    summary && showText ? formatDebtSummary(summary, locale, format) : "";
  const key = `${personId}|${kind}|${month}|${format}|${others}|${checksum(text)}`;
  // Hiding values discards any earlier success state, so it cannot reappear on re-show.
  if (blocked && done) setDone(null);
  const status = !blocked && done?.key === key ? done.result : null;

  async function copy() {
    if (!summary?.copyable) return;
    const result = await copyText(text);
    setDone({ key, result });
    // Select for manual copy only if the preview still shows exactly the text that was attempted
    // (the selection, person, format or privacy may have changed while the write was pending).
    if (result !== "copied" && area.current?.value === text) {
      area.current.focus();
      area.current.select();
    }
  }

  const stateNote = (() => {
    switch (summary?.kind) {
      case "empty":
        return t("copy.emptyAll");
      case "emptyPeriod":
        return t("copy.emptyPeriod");
      case "indeterminate":
        return t("copy.indeterminate");
      default:
        return null;
    }
  })();
  const warnKinds = [...new Set(summary?.warnings.map((w) => w.kind) ?? [])];

  return (
    <div className="grid gap-4">
      <Choice
        legend={t("copy.period")}
        name="copy-period"
        value={kind}
        onChange={setKind}
        options={PERIODS.map((p) => ({ id: p.kind, label: t(p.key) }))}
      />
      {kind === "month" && (
        <label className="grid gap-1 text-sm font-medium">
          {t("copy.month")}
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm"
          >
            {[...new Set([...months, month])].sort().map((m) => (
              <option key={m} value={m}>
                {formatMonthTitle(m, locale)}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind !== "all" && (
        <label className={OPTION}>
          <input
            type="checkbox"
            checked={others}
            onChange={(e) => setOthers(e.target.checked)}
            aria-describedby="copy-others-help"
          />
          <span className="grid">
            {t("copy.includeOthers")}
            <span
              id="copy-others-help"
              className="text-xs font-normal text-[var(--color-muted)]"
            >
              {t("copy.includeOthersHelp")}
            </span>
          </span>
        </label>
      )}
      <Choice
        legend={t("copy.format")}
        name="copy-format"
        value={format}
        onChange={setFormat}
        options={FORMATS.map((f) => ({ id: f.id, label: t(f.key) }))}
      />
      {blocked ? (
        <p role="note" className="text-sm text-[var(--color-muted)]">
          {t("copy.blocked")}
        </p>
      ) : (
        <div className="grid gap-2">
          {stateNote && (
            <p
              role={summary?.kind === "indeterminate" ? "alert" : "note"}
              className={`text-sm ${summary?.kind === "indeterminate" ? "font-semibold text-[var(--color-warning)]" : "text-[var(--color-muted)]"}`}
            >
              {stateNote}
            </p>
          )}
          {summary && !others && kind !== "all" && summary.othersAvailable && (
            <p role="note" className="text-xs text-[var(--color-muted)]">
              {t("copy.othersHint")}
            </p>
          )}
          {showText && (
            <>
              <label
                id="copy-preview-label"
                htmlFor="copy-preview"
                className="text-sm font-semibold"
              >
                {t("copy.preview")}
              </label>
              {summary?.copyable ? (
                <textarea
                  id="copy-preview"
                  ref={area}
                  readOnly
                  rows={10}
                  value={text}
                  className="w-full min-w-0 resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 font-mono text-sm"
                />
              ) : (
                // Partial totals are for conference only: not selectable, not copyable.
                <pre
                  id="copy-preview"
                  aria-labelledby="copy-preview-label"
                  onCopy={(e) => e.preventDefault()}
                  onCut={(e) => e.preventDefault()}
                  className="m-0 max-h-80 w-full min-w-0 select-none overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 font-mono text-sm"
                >
                  {text}
                </pre>
              )}
            </>
          )}
          {warnKinds.length > 0 && (
            <div
              role={summary?.kind === "partial" ? "alert" : "note"}
              className="text-sm text-[var(--color-warning)]"
            >
              <p className="m-0 font-semibold">
                {summary?.kind === "partial"
                  ? t("copy.partialBlocked")
                  : t("copy.warnTitle")}
              </p>
              <ul className="m-0 pl-5">
                {warnKinds.map((k) => (
                  <li key={k}>{t(`copy.warn.${k}`)}</li>
                ))}
              </ul>
            </div>
          )}
          {summary?.copyable && (
            <>
              <Button
                onClick={copy}
                className="w-full sm:w-auto sm:justify-self-start"
              >
                <Copy size={16} aria-hidden="true" />
                {t("copy.copy")}
              </Button>
              <p className="text-xs text-[var(--color-muted)]">
                {t("copy.clipboardNote")}
              </p>
            </>
          )}
        </div>
      )}
      <div aria-live="polite" role="status" className="text-sm font-medium">
        {status === "copied" && t("copy.copied")}
      </div>
      {(status === "denied" || status === "unavailable") && (
        <p
          role="alert"
          className="text-sm font-medium text-[var(--color-expense)]"
        >
          {t(status === "denied" ? "copy.failed" : "copy.unavailable")}
        </p>
      )}
    </div>
  );
}
