import { useT } from "../../shared/i18n/locale-context";
import { ChevronRight } from "../../shared/ui/icons";
import type { PersonRow } from "./lib/people-model";
import { DirectionText, SideValue } from "./PositionValues";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { useLocale } from "../../shared/i18n/locale-context";

const COLS =
  "grid-cols-[minmax(0,1fr)_auto] @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_1.25rem]";

function Cell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className="grid gap-0.5 text-sm">
      <span className="text-xs text-[var(--color-muted)] @2xl:sr-only">
        {label}
      </span>
      <span className="font-semibold tabular-nums">{children}</span>
    </span>
  );
}

/** Selectable people: cards on narrow containers, aligned columns from 42rem. Whole row is the button. */
export function PersonRows({
  rows,
  selectedId,
  onSelect,
}: {
  rows: PersonRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="@container min-w-0">
      <div
        aria-hidden="true"
        className={`mb-1 hidden gap-x-3 px-3 text-xs font-semibold text-[var(--color-muted)] @2xl:grid ${COLS}`}
      >
        <span>{t("dash.person")}</span>
        <span>{t("dash.receivable")}</span>
        <span>{t("dash.payable")}</span>
        <span>{t("people.netLabel")}</span>
        <span />
      </div>
      <ul
        aria-label={t("people.list")}
        className="m-0 grid list-none gap-2 p-0 @2xl:fs-card @2xl:gap-0 @2xl:divide-y @2xl:divide-[var(--color-border-subtle)] @2xl:overflow-hidden"
      >
        {rows.map((r) => {
          const selected = selectedId === r.person.id;
          return (
            <li key={r.person.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(r.person.id)}
                className={`fs-card fs-card--interactive @2xl:fs-hover grid w-full min-w-0 items-center gap-x-3 gap-y-2 p-3 text-left @2xl:rounded-none @2xl:border-0 @2xl:shadow-none ${COLS} ${selected ? "fs-selected" : ""}`}
              >
                <span className="grid min-w-0 gap-0.5 col-span-2 @2xl:col-span-1">
                  <span className="truncate font-semibold">
                    {r.person.name ?? "—"}
                  </span>
                  <span className="flex flex-wrap gap-x-2 text-xs text-[var(--color-muted)]">
                    {r.person.nickname && <span>{r.person.nickname}</span>}
                    {r.receivable.count + r.payable.count === 0 &&
                      r.receivable.state !== "unavailable" &&
                      r.payable.state !== "unavailable" && (
                        <span>{t("people.noMovements")}</span>
                      )}
                    {r.duplicateName && (
                      <span>{t("people.duplicateName")}</span>
                    )}
                  </span>
                </span>
                <Cell label={t("dash.receivable")}>
                  <SideValue side={r.receivable} />
                </Cell>
                <Cell label={t("dash.payable")}>
                  <SideValue side={r.payable} />
                </Cell>
                <Cell label={t("people.netLabel")}>
                  <span className="grid gap-0.5">
                    <CurrencyText cents={r.netCents} locale={locale} />
                    <span className="text-xs font-normal text-[var(--color-muted)]">
                      <DirectionText row={r} />
                    </span>
                  </span>
                </Cell>
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className="hidden text-[var(--color-muted)] @2xl:block"
                />
                <span className="sr-only">{t("list.openDetail")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
