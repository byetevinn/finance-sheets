import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { buildDashboard } from "../lib/dashboard-model";
import { receiptMonth } from "../lib/month";

describe("modelo do dashboard (fixture fictícia)", () => {
  const m = buildDashboard(demoSnapshot);

  it("soma dívidas individuais, sem contar o grupo de novo", () => {
    expect(demoSnapshot.debtGroups[0].balanceCents).toBe(220_000);
    expect(m.totals.receivableCents).toBe(410_000);
    expect(m.totals.payableCents).toBe(85_000);
    expect(m.totals.netCents).toBe(325_000);
  });

  it("separa atrasado, sem prazo e programado sem sobreposição", () => {
    const t = m.totals;
    expect([t.overdueCents, t.undatedCents, t.scheduledCents]).toEqual([
      50_000, 140_000, 220_000,
    ]);
    expect(t.overdueCents + t.undatedCents + t.scheduledCents).toBe(
      t.receivableCents,
    );
  });

  it("lista só meses com registros, em ordem cronológica, sem mês desconhecido", () => {
    expect(m.months.map((r) => r.month)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("calcula previsto, recebido, em aberto e pago por mês", () => {
    const nov = m.months.find((r) => r.month === "2026-11")!;
    expect(nov).toMatchObject({
      plannedCents: 50_000,
      receivedCents: 50_000,
      openCents: 0,
      paidOutCents: 30_000,
    });
    const dec = m.months.find((r) => r.month === "2026-12")!;
    expect(dec.plannedCents).toBe(170_000);
    expect(dec.openCents).toBe(170_000);
  });

  it("usa a parcela como fallback e deixa recebimento sem mês só no histórico", () => {
    const sep = m.months.find((r) => r.month === "2026-09")!;
    expect(sep.receivedCents).toBe(30_000);
    expect(sep.receivedByInstallmentCents).toBe(30_000);
    expect(m.totals.unreferencedReceivedCents).toBe(10_000);
    expect(m.totals.lifetimeReceivedCents).toBe(90_000);
    const monthly = m.months.reduce((a, r) => a + r.receivedCents, 0);
    expect(monthly + m.totals.unreferencedReceivedCents).toBe(
      m.totals.lifetimeReceivedCents,
    );
  });

  it("data efetiva tem prioridade sobre a referência da parcela", () => {
    expect(
      receiptMonth({ date: "2026-11-12", referenceMonth: "2026-10" }),
    ).toEqual({ month: "2026-11", basis: "receipt-date" });
    expect(receiptMonth({ date: null, referenceMonth: null }).basis).toBe(
      "none",
    );
  });

  it("mantém provisórios de eventos fora dos totais", () => {
    const ev = demoSnapshot.events[0];
    expect(m.provisional).toEqual({
      receivableCents: ev.provisionalReceivableCents,
      payableCents: ev.provisionalPayableCents,
      eventCount: 1,
    });
    expect(ev.provisionalReceivableCents).toBeGreaterThan(0);
    expect(m.totals.receivableCents).toBe(410_000);
  });

  it("filtra por pessoa em todas as coleções", () => {
    const ana = buildDashboard(demoSnapshot, "p-ana");
    expect(ana.totals.receivableCents).toBe(220_000);
    expect(ana.totals.payableCents).toBe(0);
    expect(ana.people.map((p) => p.name)).toEqual(["Ana Exemplo"]);
    const elisa = buildDashboard(demoSnapshot, "p-elisa");
    expect(elisa.totals.payableCents).toBe(60_000);
  });

  it("tabela por pessoa concilia com os totais", () => {
    expect(m.people.reduce((a, p) => a + p.receivableCents, 0)).toBe(
      m.totals.receivableCents,
    );
    expect(m.people.reduce((a, p) => a + p.payableCents, 0)).toBe(
      m.totals.payableCents,
    );
  });
});
