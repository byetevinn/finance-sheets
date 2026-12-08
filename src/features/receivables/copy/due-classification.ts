import type { DueKind } from "../../../shared/lib/due-kind";
import type { InstallmentView, Iso } from "../../../shared/lib/snapshot-view";

/**
 * Conservative due-date classification for the debt summary only (the shared `dueKind` is not
 * touched: it treats any unrecognized precision as confirmed, which is unsafe for billing text).
 *
 * Precision ("Precisão da data", column P) and forecast nature ("Natureza da previsão", column N)
 * are different fields and are never mixed. The contract does not catalogue the real labels; the
 * only values known from the application's own canonical vocabulary (fixtures, `dueKind`,
 * `DebtDetails`) are listed below. Matching is exact, case/accent-insensitive, no prefixes. Any
 * other label, and any contradictory combination, is `unknown`: the obligation is isolated and the
 * copy is blocked. The owner must confirm the real labels (docs/quality/homologacao-v2-0-1.md).
 */
const PRECISION = {
  exact: "exact",
  approximate: "approximate",
  flexible: "flexible",
  none: "none",
} as const;
const FORECAST = { confirmed: "confirmed", flexible: "flexible" } as const;

type P = "exact" | "approximate" | "flexible" | "none" | "missing" | "unknown";
type F = "confirmed" | "flexible" | "missing" | "unknown";

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

function precisionOf(v: string | null): P {
  if (v === null || norm(v) === "") return "missing";
  const n = norm(v);
  return (Object.values(PRECISION) as string[]).includes(n)
    ? (n as P)
    : "unknown";
}
function forecastOf(v: string | null): F {
  if (v === null || norm(v) === "") return "missing";
  const n = norm(v);
  return (Object.values(FORECAST) as string[]).includes(n)
    ? (n as F)
    : "unknown";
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

export type DueClass = { kind: "unknown" } | { kind: DueKind; dueDate: Iso };

export function classifyDue(
  i: Pick<InstallmentView, "dueDate" | "datePrecision" | "forecastKind">,
): DueClass {
  const unknown: DueClass = { kind: "unknown" };
  const p = precisionOf(i.datePrecision);
  const f = forecastOf(i.forecastKind);
  if (p === "unknown" || f === "unknown") return unknown;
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
