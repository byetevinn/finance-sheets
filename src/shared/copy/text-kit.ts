import type { Locale, MessageKey } from "../i18n/messages";
import { translate } from "../i18n/messages";
import { formatCents } from "../ui/CurrencyText";
import type { SummaryFormat } from "./copy-format";

/**
 * Text helpers shared by the generators built on top of the copy flow (bilateral summary and
 * individual history): single-line cleaning, WhatsApp *bold* only in that format, localized money.
 */
export function textKit(locale: Locale, format: SummaryFormat) {
  const wa = format === "whatsapp";
  const clean = (s: string) => {
    const flat = s.replace(/\s+/g, " ").trim();
    return wa ? flat.replace(/[*_~`]/g, "") : flat;
  };
  return {
    wa,
    t: (k: MessageKey) => translate(locale, k),
    money: (c: number) => formatCents(c, locale).replace(/\u00a0/g, " "),
    clean,
    bold: (s: string) => (wa ? `*${clean(s)}*` : clean(s)),
    bullet: wa ? "•" : "-",
  };
}
