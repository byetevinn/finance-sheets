import type { Locale } from "../i18n/messages";
import { formatDateTime } from "./format-locale";

/** Local time HH:mm; other days also show the date (PT DD/MM/YYYY, EN YYYY-MM-DD). */
export const formatSyncTime = (at: number, locale: Locale, now: number) =>
  formatDateTime(at, locale, now);
