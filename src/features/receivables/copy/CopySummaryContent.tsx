import { useEffect, useMemo, useState } from "react";
import { useLocale, useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../../shared/privacy/privacy-context";
import { Choice } from "../../../shared/copy/CopyChoice";
import { CopyCustomize } from "./CopyCustomize";
import { MonthSelect } from "../../../shared/copy/MonthSelect";
import { CopyPreview } from "../../../shared/copy/CopyPreview";
import { CopyFooter, CopyStatus } from "../../../shared/copy/CopyActionBar";
import { useCopyFlow } from "../../../shared/copy/use-copy-flow";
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
  const flow = useCopyFlow({
    text,
    copyable: Boolean(summary?.copyable),
    blocked,
    scope: `${personId}|${preset}|${kind}|${month}|${JSON.stringify(options)}|${others}`,
    onClose,
  });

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
              area={flow.area}
            />
          )}
        </div>
      )}
      <CopyStatus status={flow.status} />
      {summary?.copyable && !blocked && (
        <CopyFooter flow={flow} onClose={onClose} />
      )}
    </div>
  );
}
