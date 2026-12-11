import type { ComponentType } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle,
  CircleHelp,
  Clock,
  type IconProps,
} from "./icons";
export type Status =
  "paid" | "pending" | "overdue" | "undated" | "provisional" | "unknown";

const STYLE: Record<Status, { Icon: ComponentType<IconProps>; cls: string }> = {
  paid: { Icon: CheckCircle, cls: "text-[var(--color-income)]" },
  pending: { Icon: Clock, cls: "text-[var(--color-muted)]" },
  overdue: { Icon: AlertTriangle, cls: "text-[var(--color-expense)]" },
  undated: { Icon: CircleHelp, cls: "text-[var(--color-warning)]" },
  unknown: { Icon: CircleHelp, cls: "text-[var(--color-warning)]" },
  provisional: { Icon: CalendarClock, cls: "text-[var(--color-warning)]" },
};

export interface StatusBadgeProps {
  status: Status;
  /** Localized text; status is never conveyed by color alone (icon + text). */
  label: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const s = STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-xs font-semibold ${s.cls}`}
    >
      <s.Icon size={14} />
      {label}
    </span>
  );
}
