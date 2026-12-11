import { useT } from "../i18n/locale-context";
import type { Locale } from "../i18n/messages";
import { SelectField } from "../ui/SelectField";
import { formatMonthTitle } from "./copy-format";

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
    <SelectField
      label={t("copy.month")}
      value={month}
      onChange={onChange}
      className="w-full"
      options={[...new Set([...months, month])].sort().map((m) => ({
        value: m,
        label: formatMonthTitle(m, locale),
      }))}
    />
  );
}
