import type { ReactNode } from "react";
import type { Density } from "./list-model";

/**
 * One selectable obligation. Compact: one line of essentials; detailed: adds secondary lines.
 * The whole row is the button that opens the detail (pointer cursor, visible focus, keyboard).
 */
export function ListRow({
  title,
  subtitle,
  badges,
  amount,
  extra,
  density,
  selected,
  onSelect,
}: {
  title: string;
  subtitle: string;
  badges: ReactNode;
  amount: ReactNode;
  extra: ReactNode;
  density: Density;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={`fs-card fs-card--interactive grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-left ${density === "compact" ? "px-3 py-2" : "p-4"} ${selected ? "fs-selected" : ""}`}
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate font-semibold">{title}</span>
          <span className="truncate text-sm text-[var(--color-muted)]">
            {subtitle}
          </span>
          {density === "detailed" && (
            <span className="grid gap-1 pt-1 text-sm">{extra}</span>
          )}
        </span>
        <span className="grid justify-items-end gap-1">
          <strong className="text-lg tabular-nums">{amount}</strong>
          <span className="flex flex-wrap justify-end gap-1">{badges}</span>
        </span>
      </button>
    </li>
  );
}
