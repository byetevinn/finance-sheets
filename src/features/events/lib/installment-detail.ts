/** How the installment detail of an expense should be presented. */
export type InstallmentDetail =
  | { kind: "none" }
  | { kind: "known"; count: number; cents: number }
  | { kind: "unknown"; count: number };

/**
 * Installment detail is shown only for real multi-installment purchases.
 * A missing amount is never coerced to zero and never derived from the total.
 */
export function installmentDetail(
  count: number | null,
  cents: number | null,
): InstallmentDetail {
  if (count === null || !Number.isInteger(count) || count <= 1)
    return { kind: "none" };
  return cents === null
    ? { kind: "unknown", count }
    : { kind: "known", count, cents };
}
