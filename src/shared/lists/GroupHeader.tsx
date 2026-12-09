import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { ChevronDown } from "../ui/icons";

/**
 * Collapsible group header: name, item count and the balance of the current selection (the rows of the
 * group that are listed, summed once). Collapse state belongs to the parent and is not persisted.
 */
export function GroupHeader({
  title,
  count,
  balance,
  collapsed,
  onToggle,
  action,
}: {
  title: string;
  count: number;
  balance: ReactNode;
  collapsed: boolean;
  onToggle: () => void;
  action?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-label={`${t(collapsed ? "list.expand" : "list.collapse")}: ${title}`}
        onClick={onToggle}
        className="fs-hover inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold"
      >
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={collapsed ? "-rotate-90" : ""}
        />
        <span className="min-w-0 truncate">{title}</span>
        <span className="font-normal text-[var(--color-muted)]">
          · {count} {t("list.count")} · {t("list.groupTotal")}: {balance}
        </span>
      </button>
      {action}
    </div>
  );
}
