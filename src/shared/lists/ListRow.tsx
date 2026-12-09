import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { ChevronRight } from "../ui/icons";
import type { Density } from "./list-model";

const COLS =
  "grid-cols-[minmax(0,1fr)_auto] @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_9rem_8rem_1.25rem]";

/** Container of the rows: shared surface with discrete dividers (compact) or separate cards (detailed). */
export function RowList({
  density,
  children,
}: {
  density: Density;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="@container min-w-0">
      {density === "compact" && (
        <div
          aria-hidden="true"
          className={`mb-1 hidden gap-x-3 px-3 text-xs font-semibold text-[var(--color-muted)] @2xl:grid ${COLS}`}
        >
          <span>{t("list.col.item")}</span>
          <span>{t("list.col.due")}</span>
          <span>{t("list.col.status")}</span>
          <span className="text-right">{t("list.col.balance")}</span>
          <span />
        </div>
      )}
      <ul
        className={`m-0 list-none p-0 ${
          density === "compact"
            ? "fs-card divide-y divide-[var(--color-border-subtle)] overflow-hidden"
            : "grid gap-2"
        }`}
      >
        {children}
      </ul>
    </div>
  );
}

/**
 * One selectable obligation. Compact: aligned columns from a 42rem container (description/person, due,
 * status, balance, affordance), two responsive lines below. Detailed: card with secondary lines. The
 * whole row is the button that opens the detail (pointer cursor, visible focus, keyboard).
 */
export function ListRow({
  title,
  subtitle,
  due,
  badges,
  amount,
  extra,
  density,
  selected,
  onSelect,
}: {
  title: string;
  subtitle: string;
  due: ReactNode;
  badges: ReactNode;
  amount: ReactNode;
  extra: ReactNode;
  density: Density;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useT();
  const compact = density === "compact";
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={`grid w-full min-w-0 items-center gap-x-3 gap-y-1 text-left ${COLS} ${
          compact
            ? `fs-hover px-3 py-2 ${selected ? "fs-selected" : ""}`
            : `fs-card fs-card--interactive p-4 ${selected ? "fs-selected" : ""}`
        }`}
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate font-semibold">{title}</span>
          <span className="truncate text-sm text-[var(--color-muted)]">
            {subtitle}
          </span>
          {!compact && <span className="grid gap-1 pt-1 text-sm">{extra}</span>}
        </span>
        <strong className="col-start-2 row-start-1 justify-self-end text-lg tabular-nums @2xl:col-start-4">
          {amount}
        </strong>
        <span className="col-span-2 text-sm @2xl:col-span-1 @2xl:col-start-2 @2xl:row-start-1">
          {due}
        </span>
        <span className="col-span-2 flex flex-wrap gap-1 @2xl:col-span-1 @2xl:col-start-3 @2xl:row-start-1">
          {badges}
        </span>
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="hidden text-[var(--color-muted)] @2xl:col-start-5 @2xl:row-start-1 @2xl:block"
        />
        <span className="sr-only">{t("list.openDetail")}</span>
      </button>
    </li>
  );
}
