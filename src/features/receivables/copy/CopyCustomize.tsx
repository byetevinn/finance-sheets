import { useT } from "../../../shared/i18n/locale-context";
import type { MessageKey } from "../../../shared/i18n/messages";
import { Button } from "../../../shared/ui/Button";
import { Choice, Toggle } from "./CopyChoice";
import {
  type CopyDetail,
  type CopyGroup,
  type CopyOptions,
} from "./copy-options";
import { formatMonthTitle, type SummaryFormat } from "./debt-summary-format";
import type { SummaryPeriod } from "./debt-summary-types";
import type { Locale } from "../../../shared/i18n/messages";

const PERIODS: { id: SummaryPeriod["kind"]; key: MessageKey }[] = [
  { id: "thisMonth", key: "copy.period.thisMonth" },
  { id: "month", key: "copy.period.month" },
  { id: "next", key: "copy.period.next" },
  { id: "all", key: "copy.period.all" },
];

/** Month picker shared by the "specific month" preset and the custom panel. */
export function MonthSelect({
  month,
  months,
  locale,
  onChange,
}: {
  month: string;
  months: string[];
  locale: Locale;
  onChange: (m: string) => void;
}) {
  const t = useT();
  return (
    <label className="grid gap-1 text-sm font-medium text-[var(--color-muted)]">
      {t("copy.month")}
      <select
        value={month}
        onChange={(e) => onChange(e.target.value)}
        className="fs-control px-2 text-sm font-normal"
      >
        {[...new Set([...months, month])].sort().map((m) => (
          <option key={m} value={m}>
            {formatMonthTitle(m, locale)}
          </option>
        ))}
      </select>
    </label>
  );
}

export interface CopyCustomizeProps {
  locale: Locale;
  months: string[];
  kind: SummaryPeriod["kind"];
  onKind: (k: SummaryPeriod["kind"]) => void;
  month: string;
  onMonth: (m: string) => void;
  others: boolean;
  onOthers: (v: boolean) => void;
  options: CopyOptions;
  onOptions: (o: CopyOptions) => void;
  onReset: () => void;
  remember: boolean;
  onRemember: (v: boolean) => void;
}

/** Advanced controls of the "Custom" preset. Presentation only; nothing here touches the amounts. */
export function CopyCustomize(p: CopyCustomizeProps) {
  const t = useT();
  const set = (patch: Partial<CopyOptions>) =>
    p.onOptions({ ...p.options, ...patch });
  const plain = p.options.format === "plain";
  return (
    <div className="grid gap-4 rounded-lg bg-[var(--color-surface-2)] p-3">
      <h3 className="m-0 text-sm font-semibold">{t("copy.custom.title")}</h3>
      <Choice
        legend={t("copy.period")}
        name="copy-custom-period"
        value={p.kind}
        onChange={p.onKind}
        options={PERIODS.map((x) => ({ id: x.id, label: t(x.key) }))}
      />
      {p.kind === "month" && (
        <MonthSelect
          month={p.month}
          months={p.months}
          locale={p.locale}
          onChange={p.onMonth}
        />
      )}
      {p.kind !== "all" && (
        <Toggle
          label={t("copy.includeOthers")}
          help={t("copy.includeOthersHelp")}
          checked={p.others}
          onChange={p.onOthers}
        />
      )}
      <Choice<CopyDetail>
        legend={t("copy.detail")}
        name="copy-detail"
        value={p.options.detail}
        onChange={(detail) => set({ detail })}
        options={[
          { id: "concise", label: t("copy.detail.concise") },
          { id: "detailed", label: t("copy.detail.detailed") },
        ]}
      />
      <Choice<CopyGroup>
        legend={t("copy.group")}
        name="copy-group"
        value={p.options.group}
        onChange={(group) => set({ group })}
        columns="sm:grid-cols-3"
        options={[
          { id: "debt", label: t("copy.group.debt") },
          { id: "month", label: t("copy.group.month") },
          { id: "status", label: t("copy.group.status") },
        ]}
      />
      <Choice<SummaryFormat>
        legend={t("copy.format")}
        name="copy-format"
        value={p.options.format}
        onChange={(format) => set({ format })}
        options={[
          { id: "whatsapp", label: t("copy.format.whatsapp") },
          { id: "plain", label: t("copy.format.plain") },
        ]}
      />
      <div className="grid gap-2">
        <Toggle
          label={t("copy.opt.due")}
          checked={p.options.showDue}
          onChange={(showDue) => set({ showDue })}
        />
        <Toggle
          label={t("copy.opt.progress")}
          help={t("copy.opt.progressHelp")}
          checked={p.options.showProgress}
          onChange={(showProgress) => set({ showProgress })}
        />
        <Toggle
          label={t("copy.opt.emoji")}
          help={t("copy.opt.emojiHelp")}
          checked={p.options.emojis && !plain}
          disabled={plain}
          onChange={(emojis) => set({ emojis })}
        />
      </div>
      <Toggle
        label={t("copy.opt.remember")}
        help={t("copy.opt.rememberHelp")}
        checked={p.remember}
        onChange={p.onRemember}
      />
      <Button
        variant="secondary"
        onClick={p.onReset}
        className="justify-self-start"
      >
        {t("copy.opt.reset")}
      </Button>
    </div>
  );
}
