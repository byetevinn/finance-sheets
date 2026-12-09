import { describe, expect, it } from "vitest";
import {
  canGoNext,
  canGoPrev,
  endForMonth,
  nextMonth,
  toPoints,
  toggleSeries,
  windowOf,
} from "../lib/chart-model";
import {
  CHART_TYPE_KEY,
  loadChartType,
  saveChartType,
} from "../lib/chart-preference";
import type { MonthRow } from "../lib/dashboard-model";

const row = (month: string, n: number | null): MonthRow => ({
  month,
  plannedCents: n,
  receivedCents: n,
  receivedByInstallmentCents: 0,
  openCents: n,
  paidOutCents: 0,
});

describe("modelo do gráfico", () => {
  it("nextMonth vira o ano", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2026-03")).toBe("2026-04");
  });

  it("meses sem registros viram lacunas nulas (nunca zero) e valores existentes permanecem idênticos", () => {
    const rows = [row("2026-01", 100), row("2026-04", 0)];
    const pts = toPoints(rows);
    expect(pts.map((p) => p.month)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    expect(pts[1]).toMatchObject({
      hasData: false,
      planned: null,
      paidOut: null,
    });
    expect(pts[3]).toMatchObject({ hasData: true, planned: 0 }); // zero real continua zero
    expect(pts[0].planned).toBe(100);
  });

  it("desconhecido (null) em mês com registros continua null, não zero", () => {
    expect(toPoints([row("2026-01", null)])[0]).toMatchObject({
      hasData: true,
      planned: null,
    });
  });

  it("nenhuma linha → nenhum ponto", () => {
    expect(toPoints([])).toEqual([]);
    expect(windowOf([], "12", null).slice).toEqual([]);
  });

  it("séries: alterna e mantém ao menos uma", () => {
    expect(toggleSeries(["planned", "received"], "received")).toEqual([
      "planned",
    ]);
    expect(toggleSeries(["planned"], "planned")).toEqual(["planned"]);
    expect(toggleSeries(["received"], "planned")).toEqual([
      "planned",
      "received",
    ]);
  });

  const pts = toPoints(
    Array.from({ length: 10 }, (_, i) =>
      row(`2026-${String(i + 1).padStart(2, "0")}`, i),
    ),
  );

  it("janela termina no último mês por padrão e navega com limites", () => {
    const w = windowOf(pts, "3", null);
    expect(w.slice.map((p) => p.month)).toEqual([
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    expect(canGoNext(w, pts.length)).toBe(false);
    expect(canGoPrev(w)).toBe(true);
    const back = windowOf(pts, "3", w.end - 2);
    expect(back.slice[2].month).toBe("2026-08");
    const first = windowOf(pts, "3", -50);
    expect(first.start).toBe(0);
    expect(canGoPrev(first)).toBe(false);
  });

  it("período maior que os dados mostra tudo; 'all' ignora deslocamento", () => {
    expect(windowOf(pts, "12", null).slice).toHaveLength(10);
    expect(windowOf(pts, "all", 3).slice).toHaveLength(10);
  });

  it("hoje: janela que contém o mês atual; depois dos dados volta ao fim", () => {
    expect(endForMonth(pts, "2026-05")).toBe(4);
    expect(endForMonth(pts, "2030-01")).toBeNull();
  });

  it("preferência de tipo: só valores válidos, falha de storage não quebra", () => {
    const data = new Map<string, string>();
    const st = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    expect(loadChartType(st)).toBe("line");
    saveChartType(st, "area");
    expect(data.get(CHART_TYPE_KEY)).toBe("area");
    expect(loadChartType(st)).toBe("area");
    data.set(CHART_TYPE_KEY, "pizza");
    expect(loadChartType(st)).toBe("line");
    const broken = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
    };
    expect(loadChartType(broken)).toBe("line");
    expect(() => saveChartType(broken, "bar")).not.toThrow();
    expect(loadChartType(null)).toBe("line");
  });
});
