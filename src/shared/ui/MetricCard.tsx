import type { ComponentType, ReactNode } from "react";
import type { IconProps } from "./icons";

export interface MetricCardProps {
  label: string;
  /** Pre-formatted value node, e.g. <CurrencyText />. */
  value: ReactNode;
  hint?: string;
  icon?: ComponentType<IconProps>;
  tone?: "income" | "expense" | "neutral";
}

const BAR = {
  income: "bg-[var(--color-income)]",
  expense: "bg-[var(--color-expense)]",
  neutral: "bg-[var(--color-primary)]",
};

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: MetricCardProps) {
  return (
    <section className="relative min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 pl-5">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${BAR[tone]}`}
      />
      <h3 className="flex items-center gap-2 text-sm font-medium text-[var(--color-muted)]">
        {Icon && <Icon size={16} />}
        {label}
      </h3>
      <p className="mt-1 break-words text-xl font-bold sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>}
    </section>
  );
}
