import { describe, expect, it } from "vitest";
import { SessionBench } from "../session-bench";

describe("benchmark em memória", () => {
  it("correlaciona fallback e gesto e marca commit do dashboard", () => {
    let now = 0;
    const bench = new SessionBench(() => now);
    bench.start("recover");
    now = 10;
    bench.mark("gisReady");
    now = 20;
    bench.finish("fallback");
    bench.start("gesture");
    now = 30;
    bench.mark("authorized");
    now = 40;
    bench.finish("ready");
    now = 45;
    bench.mark("dashboardCommitted");
    expect(bench.runs[1]).toMatchObject({
      followsAttempt: 1,
      clicks: 1,
      marks: { authorized: 10, dashboardCommitted: 25 },
    });
    expect(bench.report().gesture?.noAppClicksRate).toBe(0);
  });
  it("calcula mediana de amostras pares e P95 por posição", () => {
    let now = 0;
    const bench = new SessionBench(() => now);
    for (const duration of [10, 20, 30, 40]) {
      bench.start("gesture");
      now += duration;
      bench.finish("ready");
    }
    expect(bench.report().gesture?.metrics.total).toEqual({
      min: 10,
      median: 25,
      p95: 40,
      max: 40,
    });
  });
});
