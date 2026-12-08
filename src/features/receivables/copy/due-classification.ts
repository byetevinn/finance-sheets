import type { InstallmentView, Iso } from "../../../shared/lib/snapshot-view";
import type { SummaryDueKind } from "./debt-summary-types";

/**
 * Conservative due-date classification for the debt summary only (the shared `dueKind` is not
 * touched: it treats any unrecognized precision as confirmed, which is unsafe for billing text).
 *
 * Precision ("Precisão da data", column P) and forecast nature ("Natureza da previsão", column N)
 * are different fields and are never mixed. The contract does not catalogue the real labels; the
 * only values known from the application's own canonical vocabulary (fixtures, `dueKind`,
 * `DebtDetails`) are listed below. Matching is exact, case/accent-insensitive, no prefixes. Any
 * other label, and any contradictory combination, is `unknown`: the obligation is isolated and the
 * copy is blocked.
 *
 * Real vocabulary observed by the owner in production (#120, categories only), added as aliases:
 *   nature "Vencimento confirmado"    + precision "Exata"        → confirmed date;
 *   nature "Previsão aproximada"      + precision "Aproximada"   → approximate date (estimate);
 *   nature "Mínimo mensal flexível"   + precision "Somente mês"  → monthly commitment by competence.
 * Nothing beyond the observed labels and the existing canonical (English) ones is inferred.
 */
const PRECISION: Record<string, P> = {
  exact: "exact",
  exata: "exact",
  approximate: "approximate",
  aproximada: "approximate",
  flexible: "flexible",
  none: "none",
  "somente mes": "month",
};
const FORECAST: Record<string, F> = {
  confirmed: "confirmed",
  "vencimento confirmado": "confirmed",
  flexible: "flexible",
  "previsao aproximada": "approximate",
  "minimo mensal flexivel": "monthly",
};

type P =
  | "exact"
  | "approximate"
  | "flexible"
  | "none"
  | "month"
  | "missing"
  | "unknown";
type F =
  "confirmed" | "approximate" | "flexible" | "monthly" | "missing" | "unknown";

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

function precisionOf(v: string | null): P {
  if (v === null || norm(v) === "") return "missing";
  return Object.hasOwn(PRECISION, norm(v)) ? PRECISION[norm(v)] : "unknown";
}
function forecastOf(v: string | null): F {
  if (v === null || norm(v) === "") return "missing";
  return Object.hasOwn(FORECAST, norm(v)) ? FORECAST[norm(v)] : "unknown";
}

/** Real calendar date in ISO form (rejects 2026-02-31 and malformed text). */
export function isValidIsoDate(d: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return false;
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, da));
  return (
    t.getUTCFullYear() === y &&
    t.getUTCMonth() === mo - 1 &&
    t.getUTCDate() === da
  );
}

export type DueClass =
  { kind: "unknown" } | { kind: SummaryDueKind; dueDate: Iso };

export function classifyDue(
  i: Pick<InstallmentView, "dueDate" | "datePrecision" | "forecastKind">,
): DueClass {
  const unknown: DueClass = { kind: "unknown" };
  const p = precisionOf(i.datePrecision);
  const f = forecastOf(i.forecastKind);
  if (p === "unknown" || f === "unknown") return unknown;
  const hasDate = !!i.dueDate && isValidIsoDate(i.dueDate);
  // Monthly commitment: competence month only; the stored day is a technical cut-off, not a due day.
  if (p === "month" || f === "monthly") {
    return p === "month" && f === "monthly" && hasDate
      ? { kind: "monthly", dueDate: i.dueDate }
      : unknown;
  }
  // Nature "approximate forecast" only together with an approximate, valid date.
  if (f === "approximate") {
    return p === "approximate" && hasDate
      ? { kind: "approximate", dueDate: i.dueDate }
      : unknown;
  }
  const flexible = p === "flexible" || f === "flexible";
  if (p === "flexible" && f === "confirmed") return unknown;
  if (!i.dueDate) {
    // No date: only "none"/flexible/empty make sense; a claim of a firm date contradicts it.
    if (p === "exact" || p === "approximate" || f === "confirmed")
      return unknown;
    return { kind: flexible ? "flexible" : "none", dueDate: null };
  }
  if (!isValidIsoDate(i.dueDate)) return unknown;
  // A date is present: precision must say how reliable it is; absence is not "confirmed".
  if (p === "missing" || p === "none") return unknown;
  if (p === "flexible") return { kind: "flexible", dueDate: null };
  if (f === "flexible") return unknown; // exact/approximate date vs flexible nature
  if (p === "exact")
    return f === "confirmed" || f === "missing"
      ? { kind: "confirmed", dueDate: i.dueDate }
      : unknown;
  // approximate date: a "confirmed" nature contradicts it.
  return f === "missing"
    ? { kind: "approximate", dueDate: i.dueDate }
    : unknown;
}
