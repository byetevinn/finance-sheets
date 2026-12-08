/**
 * Opt-in, in-memory timing of the sign-in pipeline (no telemetry, no storage, no network, no
 * account data). Enabled only with `?bench=1`; the owner reads it from the console:
 * `__fsBench.report()`. A "run" is one controlled attempt or one user gesture.
 */
export type BenchKind = "recover" | "gesture";
export type BenchOutcome = "ready" | "fallback" | "mismatch" | "error";
export type BenchMetric =
  | "gisReady"
  | "authorized"
  | "identity"
  | "sheets"
  | "ready"
  | "dashboardCommitted";

export interface BenchRun {
  kind: BenchKind;
  attempt: number;
  followsAttempt?: number;
  /** Gestures needed to get here: 0 for an automatic attempt, 1 for a click. */
  clicks: number;
  marks: Partial<Record<BenchMetric, number>>;
  outcome?: BenchOutcome;
  /** Time until the outcome (ready, or the fallback screen). */
  totalMs?: number;
}

export interface BenchSummary {
  runs: number;
  /** Runs whose controller became ready / all completed runs of the kind. */
  successRate: number;
  /** Controller ready with zero application clicks; Google interactions are not observed. */
  noAppClicksRate: number;
  metrics: Partial<
    Record<
      BenchMetric | "total",
      { min: number; median: number; p95: number; max: number }
    >
  >;
}

const q = (sorted: number[], p: number) =>
  sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];

export class SessionBench {
  readonly runs: BenchRun[] = [];
  private fallbackAttempt: number | undefined;
  private current: { run: BenchRun; t0: number } | null = null;

  constructor(private readonly clock: () => number = () => performance.now()) {}

  start(kind: BenchKind): void {
    const run: BenchRun = {
      kind,
      attempt: this.runs.length + 1,
      ...(kind === "gesture" && this.fallbackAttempt
        ? { followsAttempt: this.fallbackAttempt }
        : {}),
      clicks: kind === "gesture" ? 1 : 0,
      marks: {},
    };
    this.fallbackAttempt = undefined;
    this.current = { run, t0: this.clock() };
    this.runs.push(run);
  }

  mark(metric: BenchMetric): void {
    if (this.current) {
      this.current.run.marks[metric] = this.clock() - this.current.t0;
      if (
        metric === "dashboardCommitted" &&
        this.current.run.outcome === "ready"
      )
        this.current = null;
    }
  }

  finish(outcome: BenchOutcome): void {
    const c = this.current;
    if (!c) return;
    c.run.outcome = outcome;
    c.run.totalMs = this.clock() - c.t0;
    if (outcome === "fallback" && c.run.kind === "recover")
      this.fallbackAttempt = c.run.attempt;
    if (outcome !== "ready") this.current = null;
  }

  report(): Record<BenchKind, BenchSummary | null> {
    const summarize = (kind: BenchKind): BenchSummary | null => {
      const runs = this.runs.filter((r) => r.kind === kind && r.outcome);
      if (runs.length === 0) return null;
      const ok = runs.filter((r) => r.outcome === "ready");
      const metrics: BenchSummary["metrics"] = {};
      const names: (BenchMetric | "total")[] = [
        "gisReady",
        "authorized",
        "identity",
        "sheets",
        "ready",
        "dashboardCommitted",
        "total",
      ];
      for (const name of names) {
        const values = runs
          .map((r) => (name === "total" ? r.totalMs : r.marks[name]))
          .filter((v): v is number => typeof v === "number")
          .sort((a, b) => a - b);
        if (values.length)
          metrics[name] = {
            min: Math.round(values[0]),
            median: Math.round(
              (values[Math.floor((values.length - 1) / 2)] +
                values[Math.floor(values.length / 2)]) /
                2,
            ),
            p95: Math.round(q(values, 0.95)),
            max: Math.round(values[values.length - 1]),
          };
      }
      return {
        runs: runs.length,
        successRate: ok.length / runs.length,
        noAppClicksRate: ok.filter((r) => r.clicks === 0).length / runs.length,
        metrics,
      };
    };
    return { recover: summarize("recover"), gesture: summarize("gesture") };
  }
}
