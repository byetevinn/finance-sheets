import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatMonth } from "../../shared/lib/month";
import { Button } from "../../shared/ui/Button";
import { SelectField } from "../../shared/ui/SelectField";
import { categoryLabelKey } from "./CategoryIcon";
import {
  NO_CATEGORY,
  NO_DATE,
  NO_EXPENSE_FILTERS,
  hasExpenseFilters,
  type ExpenseFilters,
  type ExpenseOptions,
} from "./lib/expense-filter";

/** Category, payer, participant and month filters; offers only what the event's data contains. */
export function ExpenseFilterBar({
  options,
  filters,
  onFilters,
  categoryLabel,
}: {
  options: ExpenseOptions;
  filters: ExpenseFilters;
  onFilters: (f: ExpenseFilters) => void;
  categoryLabel: (c: string | null) => string;
}) {
  const t = useT();
  const locale = useLocale();
  const set = (patch: Partial<ExpenseFilters>) =>
    onFilters({ ...filters, ...patch });
  const person = (p: { id: string; name: string | null }) => ({
    value: p.id,
    label: p.name ?? t("ev.unknownPerson"),
  });
  return (
    <div className="flex flex-wrap items-end gap-3">
      <SelectField
        label={t("evx.filter.category")}
        allLabel={t("filter.all")}
        value={filters.category}
        onChange={(v) => set({ category: v })}
        options={options.categories.map((c) => ({
          value: c === null ? NO_CATEGORY : c,
          label: categoryLabelKey(c)
            ? t(categoryLabelKey(c)!)
            : categoryLabel(c),
        }))}
      />
      <SelectField
        label={t("evx.filter.payer")}
        allLabel={t("filter.all")}
        value={filters.payerId}
        onChange={(v) => set({ payerId: v })}
        options={options.payers.map(person)}
      />
      {options.participants.length > 0 && (
        <SelectField
          label={t("evx.filter.participant")}
          allLabel={t("filter.all")}
          value={filters.participantId}
          onChange={(v) => set({ participantId: v })}
          options={options.participants.map(person)}
        />
      )}
      <SelectField
        label={t("evx.filter.period")}
        allLabel={t("filter.allMonths")}
        value={filters.month}
        onChange={(v) => set({ month: v })}
        options={[
          ...options.months.map((m) => ({
            value: m,
            label: formatMonth(m, locale),
          })),
          ...(options.hasUndated
            ? [{ value: NO_DATE, label: t("evx.filter.noDate") }]
            : []),
        ]}
      />
      {hasExpenseFilters(filters) && (
        <Button
          variant="secondary"
          onClick={() => onFilters(NO_EXPENSE_FILTERS)}
        >
          {t("evx.filter.clear")}
        </Button>
      )}
    </div>
  );
}
