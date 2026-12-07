import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { buildReceivables, NO_FILTERS } from "../lib/receivables-model";

describe("modelo de recebíveis (fixture fictícia)", () => {
  const all = buildReceivables(demoSnapshot);

  it("concilia o saldo com as dívidas individuais, sem somar o grupo", () => {
    expect(all.rows).toHaveLength(4);
    expect(all.totals.balanceCents).toBe(410_000);
    expect(all.rows.filter((r) => r.group).length).toBe(2);
    expect(
      (all.totals.overdueCents ?? 0) +
        (all.totals.undatedCents ?? 0) +
        (all.totals.scheduledCents ?? 0),
    ).toBe(all.totals.balanceCents);
  });

  it("não aponta divergência em dados coerentes e preserva histórico/acordos", () => {
    expect(all.rows.every((r) => !r.diverges)).toBe(true);
    const d3 = all.rows.find((r) => r.debt.id === "d3")!;
    expect(d3.agreements.map((a) => a.version)).toEqual([1, 2]);
    expect(d3.history).toHaveLength(1);
    expect(d3.installments.map((i) => i.number)).toEqual([1, 2]);
  });

  it("filtra por pessoa, situação e mês", () => {
    expect(
      buildReceivables(demoSnapshot, { ...NO_FILTERS, personId: "p-ana" }).rows,
    ).toHaveLength(2);
    const overdue = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      bucket: "overdue",
    });
    expect(overdue.rows.map((r) => r.debt.id)).toEqual(["d1"]);
    const undated = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      bucket: "undated",
    });
    expect(undated.rows.map((r) => r.debt.id)).toEqual(["d2", "d3"]);
    const nov = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      month: "2026-11",
    });
    expect(nov.rows.map((r) => r.debt.id)).toEqual(["d1"]);
  });

  it("lista apenas meses com registros", () => {
    expect(all.months).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("mostra divergência e pagamento a maior sem corrigir os dados", () => {
    const broken = structuredClone(demoSnapshot);
    broken.debts[0].balanceCents = -5_000; // recebeu a mais
    const row = buildReceivables(broken).rows[0];
    expect(row.diverges).toBe(true);
    expect(row.overpaidCents).toBe(5_000);
    expect(row.debt.balanceCents).toBe(-5_000);
  });
});
