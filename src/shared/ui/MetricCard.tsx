import type { ComponentType, ReactNode } from "react";
import { usePrivacy } from "../privacy/privacy-context";
import type { IconProps } from "./icons";
import { CountUpProvider } from "./count-up";
import { useTextChangeAnimation } from "./motion";
import { HelpTip } from "./Tooltip";

export interface MetricCardProps {
  label: string;
  /** Pre-formatted value node, e.g. <CurrencyText />. */
  value: ReactNode;
  hint?: string;
  icon?: ComponentType<IconProps>;
  tone?: "income" | "expense" | "warning" | "neutral";
  /** Card emphasis; defaults from the tone (financial for amounts, attention for warnings). */
  variant?: "primary" | "financial" | "attention" | "info" | "content";
  /** Real drill-down: the label becomes a stretched button (whole card clickable), else the card is static. */
  onActivate?: () => void;
  /** On-demand explanation (competence, history, calculation) next to the label. */
  help?: { label: string; text: string };
}

const VARIANT_BY_TONE = {
  income: "financial",
  expense: "financial",
  warning: "attention",
  neutral: "content",
} as const;

/** Icon chip: semantic color on a soft tint (color is never the only signal: label stays visible). */
const CHIP = {
  income: "bg-[var(--tint-income)] text-[var(--color-income)]",
  expense: "bg-[var(--tint-expense)] text-[var(--color-expense)]",
  warning: "bg-[var(--tint-warning)] text-[var(--color-warning)]",
  neutral: "bg-[var(--color-primary-soft)] text-[var(--color-primary)]",
};

/** Short title, dominant value, optional hint. The base card for every metric in the app. */
export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  variant = VARIANT_BY_TONE[tone],
  onActivate,
  help,
}: MetricCardProps) {
  // The new value is exact at once; a brief fade marks a real change (never while values are hidden).
  const valueRef = useTextChangeAnimation<HTMLParagraphElement>(
    usePrivacy().hidden,
  );
  return (
    <section
      className={`fs-card fs-card--${variant} relative min-w-0 p-4 ${onActivate ? "fs-card--interactive" : ""}`}
    >
      <h3 className="flex items-center gap-2 text-sm font-medium text-[var(--color-muted)]">
        {Icon && (
          <span
            className={`grid size-7 shrink-0 place-items-center rounded-lg ${CHIP[tone]}`}
          >
            <Icon size={16} />
          </span>
        )}
        {onActivate ? (
          <button
            type="button"
            onClick={onActivate}
            className="min-w-0 text-left font-medium after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
          >
            {label}
          </button>
        ) : (
          <span className="min-w-0">{label}</span>
        )}
        {help && (
          <span className="relative z-10 ml-auto">
            <HelpTip label={help.label} text={help.text} />
          </span>
        )}
      </h3>
      <p
        ref={valueRef}
        className="mt-2 break-words text-2xl font-bold leading-tight tracking-tight"
      >
        <CountUpProvider>{value}</CountUpProvider>
      </p>
      {hint && <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>}
    </section>
  );
}
