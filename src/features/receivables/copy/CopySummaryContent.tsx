import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../../shared/privacy/privacy-context";
import { Button } from "../../../shared/ui/Button";
import { Copy } from "../../../shared/ui/icons";
import { Choice } from "./CopyChoice";
import { CopyCustomize, MonthSelect } from "./CopyCustomize";
import { CopyPreview } from "./CopyPreview";
import { copyText, type CopyResult } from "./copy-clipboard";
import {
  PRESETS,
  PRESET_ORDER,
  clearCustomOptions,
  loadCustomOptions,
  normalizeOptions,
  saveCustomOptions,
  type CopyOptions,
  type PresetId,
} from "./copy-options";
import { generateCopyText } from "./copy-text";
import { buildDebtSummary, summaryMonths } from "./debt-summary-model";
import type { SummaryPeriod } from "./debt-summary-types";
import { planProgress } from "./plan-progress";

const PRESET_KEY: Record<PresetId, MessageKey> = {
  month: "copy.preset.month",
  all: "copy.preset.all",
  next: "copy.preset.next",
  specific: "copy.preset.specific",
  custom: "copy.preset.custom",
};
/** Cheap non-cryptographic digest: ties the success message to the exact text without keeping it. */
const checksum = (s: string) =>
  [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, s.length);
const CLOSE_DELAY_MS = 700;

const browserStore = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Preset picker + preview + explicit copy. The text is derived on render and never stored,
 * cached or logged; while values or identification are hidden nothing is generated. Quick presets
 * always start from their own fixed definition; only the Custom preset can use remembered options.
 */
export function CopySummaryContent({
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
  const blocked = usePrivacy().hidden || usePersonalPrivacy().hidden;
  const [preset, setPreset] = useState<PresetId>("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [customKind, setCustomKind] =
    useState<SummaryPeriod["kind"]>("thisMonth");
  const [customOthers, setCustomOthers] = useState(false);
  const saved = useMemo(() => loadCustomOptions(browserStore()), []);
  const [custom, setCustom] = useState<CopyOptions>(
    saved ?? PRESETS.custom.options,
  );
  const [remember, setRemember] = useState(saved !== null);
  const [closeAfter, setCloseAfter] = useState(false);
  const [done, setDone] = useState<{ key: string; result: CopyResult } | null>(
    null,
  );
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (remember) saveCustomOptions(browserStore(), custom);
    else clearCustomOptions(browserStore());
  }, [remember, custom]);

  const def = PRESETS[preset];
  const kind: SummaryPeriod["kind"] =
    preset === "custom" ? customKind : (def.period as SummaryPeriod["kind"]);
  const others =
    preset === "custom" ? customOthers : def.includeOthers && kind !== "all";
  const options = normalizeOptions(preset === "custom" ? custom : def.options);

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
  const plans = useMemo(
    () =>
      new Map(
        blocked
          ? []
          : snapshot.debts
              .filter((d) => d.personId === personId)
              .map((d) => [d.id, planProgress(snapshot, d.id)] as const),
      ),
    [blocked, snapshot, personId],
  );
  const showText = summary?.kind === "ok" || summary?.kind === "partial";
  const text =
    summary && showText
      ? generateCopyText(summary, locale, options, plans, today)
      : "";
  const key = `${personId}|${preset}|${kind}|${month}|${JSON.stringify(options)}|${others}|${checksum(text)}`;
  // Hiding values discards any earlier success state, so it cannot reappear on re-show.
  if (blocked && done) setDone(null);
  const status = !blocked && done?.key === key ? done.result : null;

  async function copy() {
    if (!summary?.copyable) return;
    const result = await copyText(text);
    setDone({ key, result });
    // Select for manual copy only if the preview still shows exactly the text that was attempted.
    if (result !== "copied" && area.current?.value === text) {
      area.current.focus();
      area.current.select();
    }
    if (result === "copied" && closeAfter && onClose)
      timer.current = setTimeout(onClose, CLOSE_DELAY_MS);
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
      <Choice<PresetId>
        legend={t("copy.preset")}
        name="copy-preset"
        value={preset}
        onChange={setPreset}
        options={PRESET_ORDER.map((id) => ({
          id,
          label: t(PRESET_KEY[id]),
        }))}
      />
      {preset === "specific" && (
        <MonthSelect
          month={month}
          months={months}
          locale={locale}
          onChange={setMonth}
        />
      )}
      {preset === "custom" && (
        <CopyCustomize
          locale={locale}
          months={months}
          kind={customKind}
          onKind={setCustomKind}
          month={month}
          onMonth={setMonth}
          others={customOthers}
          onOthers={setCustomOthers}
          options={custom}
          onOptions={setCustom}
          onReset={() => {
            setCustom(PRESETS.custom.options);
            setCustomKind("thisMonth");
            setCustomOthers(false);
          }}
          remember={remember}
          onRemember={setRemember}
        />
      )}
      {blocked ? (
        <p role="note" className="text-sm text-[var(--color-muted)]">
          {t("copy.blocked")}
        </p>
      ) : (
        <div className="grid gap-3">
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
          {warnKinds.length > 0 && (
            <div
              role={summary?.kind === "partial" ? "alert" : "note"}
              className="rounded-lg bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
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
          {showText && (
            <CopyPreview
              text={text}
              format={options.format}
              copyable={Boolean(summary?.copyable)}
              area={area}
            />
          )}
        </div>
      )}
      <div
        aria-live="polite"
        role="status"
        className="text-sm font-medium text-[var(--color-income)]"
      >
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
      {summary?.copyable && !blocked && (
        <div className="sticky bottom-0 -mx-4 -mb-4 grid gap-1 border-t border-[var(--color-border-subtle)] bg-[var(--color-bg)] px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {onClose && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={closeAfter}
                onChange={(e) => setCloseAfter(e.target.checked)}
              />
              {t("copy.closeAfter")}
            </label>
          )}
          <Button onClick={copy} className="w-full">
            <Copy size={16} aria-hidden="true" />
            {t("copy.copy")}
          </Button>
        </div>
      )}
    </div>
  );
}
