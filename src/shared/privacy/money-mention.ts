import { MASK } from "../ui/CurrencyText";

/** "R$ 1.234,56", "1.234,56", "12,50" or "12.50" fragments. Best effort only. */
const AMOUNT =
  /R\$\s*-?\d[\d.,]*|\b\d{1,3}(?:\.\d{3})+(?:,\d{2})?\b|\b\d+[.,]\d{2}\b/g;

/** Currency symbols/codes and unit words (PT/EN). Deliberately excludes ambiguous words like "real". */
const CURRENCY =
  /[$€£¥]|(?<![\p{L}])(?:reais|centavos?|d[oó]lar(?:es)?|euros?|dollars?|bucks?|cents?|pounds?|pesos?|usd|brl|eur|gbp)(?![\p{L}])/iu;

export const redactAmounts = (text: string | null): string | null =>
  text === null ? null : text.replace(AMOUNT, MASK);

/**
 * Conservative policy for structured names: a name is treated as carrying financial information
 * when it holds an amount-looking number or a currency symbol/code/unit word. It does NOT detect
 * arbitrary amounts spelled out without a unit ("mil", "five hundred"); that limit is intrinsic.
 */
export function mentionsMoney(text: string | null): boolean {
  if (!text) return false;
  AMOUNT.lastIndex = 0;
  return AMOUNT.test(text) || CURRENCY.test(text);
}
