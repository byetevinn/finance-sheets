import type { Locale } from "../i18n/messages";

export interface CurrencyTextProps {
  /** Integer centavos. Never floats. */
  cents: number;
  locale: Locale;
  /** Colors by sign: income green, expense red. */
  tone?: "auto" | "neutral";
}

export function formatCents(cents: number, locale: Locale): string {
  if (!Number.isSafeInteger(cents))
    throw new RangeError("cents must be a safe integer");
  const abs = Math.abs(cents);
  const reais = Math.trunc(abs / 100) + (abs % 100) / 100; // display only
  const text = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "BRL",
  }).format(reais);
  return cents < 0 ? `-${text}` : text;
}

export function CurrencyText({
  cents,
  locale,
  tone = "neutral",
}: CurrencyTextProps) {
  const color =
    tone === "auto" && cents !== 0
      ? cents > 0
        ? "text-[var(--color-income)]"
        : "text-[var(--color-expense)]"
      : "";
  return (
    <span className={`tabular whitespace-nowrap ${color}`}>
      {formatCents(cents, locale)}
    </span>
  );
}
