import type { Locale } from "../../../shared/i18n/messages";
import { composeCompact } from "./compose-compact";
import {
  isLegacyLayout,
  normalizeOptions,
  type CopyOptions,
} from "./copy-options";
import { formatDebtSummary } from "./debt-summary-format";
import type { DebtSummary } from "./debt-summary-types";
import type { PlanProgress } from "./plan-progress";

/**
 * Single entry point of the copy text. The detailed, by-month layout without extras is the
 * original generator (kept byte-for-byte); every other layout is the compact generator, fed by
 * the same proven summary. Its output is exactly the preview and the clipboard text.
 */
export function generateCopyText(
  summary: DebtSummary,
  locale: Locale,
  rawOptions: CopyOptions,
  plans: ReadonlyMap<string, PlanProgress | null>,
  today: string,
): string {
  const options = normalizeOptions(rawOptions);
  return isLegacyLayout(options)
    ? formatDebtSummary(summary, locale, options.format)
    : composeCompact({ summary, locale, options, plans, today });
}
