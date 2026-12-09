import { translate, type Locale } from "../i18n/messages";
import { usePrivacy } from "../privacy/privacy-context";
import { useLayoutEffect, useRef } from "react";
import { runCountUp, shouldCountUp, useCountUpEnabled } from "./count-up";

/** Fixed-length mask: independent of the amount, never derived from it. */
export const MASK = "R$ •••••";

export interface CurrencyTextProps {
  /** Integer centavos, or null when unknown (never shown as zero). */
  cents: number | null;
  locale: Locale;
  /** Colors by sign: income green, expense red. */
  tone?: "auto" | "neutral";
}

export function formatCents(cents: number | null, locale: Locale): string {
  if (cents === null) return "—";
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
  const { hidden } = usePrivacy();
  const enabled = useCountUpEnabled();
  const previous = useRef<number | null | undefined>(undefined);
  const inner = useRef<HTMLSpanElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    // Hidden/disabled values never animate and never keep a frame: any run is dropped at once.
    cancel.current?.();
    cancel.current = null;
    if (
      !hidden &&
      enabled &&
      inner.current &&
      shouldCountUp(previous.current, cents)
    )
      cancel.current = runCountUp(
        inner.current,
        previous.current,
        cents as number,
        (c) => formatCents(c, locale),
      );
    previous.current = hidden ? undefined : cents;
    return () => {
      cancel.current?.();
      cancel.current = null;
    };
  }, [cents, hidden, enabled, locale]);
  if (cents === null) {
    return (
      <span className="tabular whitespace-nowrap text-[var(--color-muted)]">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{translate(locale, "value.unknown")}</span>
      </span>
    );
  }
  if (hidden) {
    return (
      <span className="tabular whitespace-nowrap">
        <span aria-hidden="true">{MASK}</span>
        <span className="sr-only">
          {translate(locale, "privacy.hiddenValue")}
        </span>
      </span>
    );
  }
  const color =
    tone === "auto" && cents !== 0
      ? cents > 0
        ? "text-[var(--color-income)]"
        : "text-[var(--color-expense)]"
      : "";
  return (
    <span className={`tabular relative whitespace-nowrap ${color}`}>
      <span ref={inner}>{formatCents(cents, locale)}</span>
    </span>
  );
}

/** Plain-text variant for strings that embed an amount (hints). Returns the mask while hidden. */
export function useMoneyText(locale: Locale): (cents: number | null) => string {
  const { hidden } = usePrivacy();
  return (cents) =>
    hidden && cents !== null ? MASK : formatCents(cents, locale);
}
