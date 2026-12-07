export type Status = "paid" | "pending" | "overdue" | "undated" | "provisional";

const STYLE: Record<Status, { icon: string; cls: string }> = {
  paid: { icon: "✓", cls: "text-[var(--color-income)]" },
  pending: { icon: "◷", cls: "text-[var(--color-muted)]" },
  overdue: { icon: "!", cls: "text-[var(--color-expense)]" },
  undated: { icon: "?", cls: "text-[var(--color-warning)]" },
  provisional: { icon: "~", cls: "text-[var(--color-warning)]" },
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
      className={`inline-flex items-center gap-1 rounded-full border border-current px-2 py-0.5 text-xs font-semibold ${s.cls}`}
    >
      <span aria-hidden="true">{s.icon}</span>
      {label}
    </span>
  );
}
