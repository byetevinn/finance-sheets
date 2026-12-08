import { describe, expect, it } from "vitest";
import { buildDebtSummary, summaryMonths } from "../copy/debt-summary-model";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const build = (
  s: ReturnType<typeof snap>,
  period: Parameters<typeof buildDebtSummary>[2],
  who = "pa",
) => buildDebtSummary(s, who, period, TODAY);

describe("resumo de débitos: competência e saldo", () => {
  it("dívida de R$1.000 com parcela de R$250 no mês mostra R$250, não o saldo integral", () => {
    const s = snap(
      [d("d1", "Parcela de equipamento", 100_000)],
      [
        p("i1", "d1", 1, "2026-12-10", 25_000),
        p("i2", "d1", 2, "2027-01-10", 25_000),
        p("i3", "d1", 3, "2027-02-10", 25_000),
        p("i4", "d1", 4, "2027-03-10", 25_000),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.months).toHaveLength(1);
    expect(r.months[0].subtotalCents).toBe(25_000);
    expect(r.totalCents).toBe(25_000);
    expect(r.months[0].items[0].number).toBe(1);
    expect(r.incomplete).toBe(false);
  });

  it("exemplo fictício: várias dívidas somam R$555,50 em centavos inteiros", () => {
    const s = snap(
      [
        d("d1", "Parcela de equipamento", 35_000),
        d("d2", "Despesa compartilhada", 8_550),
        d("d3", "Compra de acessórios", 12_000),
      ],
      [
        p("i1", "d1", 1, "2026-12-05", 35_000),
        p("i2", "d2", 1, "2026-12-20", 8_550),
        p("i3", "d3", 1, "2026-12-28", 12_000),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.totalCents).toBe(55_550);
    expect(r.months[0].items.find((i) => i.debtId === "d1")?.late).toBe(true);
    expect(r.months[0].items.every((i) => i.number === null)).toBe(true);
  });

  it("pagamento parcial: usa o saldo aberto da parcela; quitada sai", () => {
    const s = snap(
      [d("d1", "Parcial", 15_000), d("d2", "Quitada", 0)],
      [
        p("i1", "d1", 1, "2026-12-10", 15_000, {
          receivedCents: 10_000,
          expectedCents: 25_000,
        }),
        p("i2", "d2", 1, "2026-12-10", 0),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.totalCents).toBe(15_000);
    expect(r.months[0].items).toHaveLength(1);
  });

  it("mês específico e próximos meses respeitam competência e cronologia", () => {
    const s = snap(
      [d("d1", "Plano", 75_000)],
      [
        p("i1", "d1", 1, "2026-12-10", 25_000),
        p("i2", "d1", 2, "2027-01-10", 25_000),
        p("i3", "d1", 3, "2027-02-10", 25_000),
      ],
    );
    const jan = build(s, { kind: "month", month: "2027-01" });
    expect(jan.months.map((m) => m.month)).toEqual(["2027-01"]);
    expect(jan.totalCents).toBe(25_000);
    const next = build(s, { kind: "next" });
    expect(next.months.map((m) => m.month)).toEqual(["2027-01", "2027-02"]);
    expect(next.totalCents).toBe(50_000);
    const all = build(s, { kind: "all" });
    expect(all.months.map((m) => m.month)).toEqual([
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
    expect(all.totalCents).toBe(75_000);
  });

  it("atraso anterior fica separado e entra no total sem entrar no subtotal do mês", () => {
    const s = snap(
      [d("d1", "Atrasada", 20_000), d("d2", "Do mês", 5_000)],
      [
        p("i1", "d1", 1, "2026-10-10", 20_000),
        p("i2", "d2", 1, "2026-12-15", 5_000),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.overdue.map((i) => i.amountCents)).toEqual([20_000]);
    expect(r.months[0].subtotalCents).toBe(5_000);
    expect(r.totalCents).toBe(25_000);
    expect(build(s, { kind: "next" }).overdue).toHaveLength(1);
  });

  it("data aproximada e sem prazo ficam em seções próprias, fora de subtotais", () => {
    const s = snap(
      [
        d("d1", "Aprox", 10_000),
        d("d2", "Livre", 7_000),
        d("d3", "Sem plano", 3_000, { undatedCents: 3_000 }),
      ],
      [
        p("i1", "d1", 1, "2026-12-20", 10_000, {
          datePrecision: "approximate",
        }),
        p("i2", "d2", 1, null, 7_000, {
          forecastKind: "flexible",
          datePrecision: "none",
        }),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.months).toHaveLength(0);
    expect(r.approximate.map((i) => i.amountCents)).toEqual([10_000]);
    expect(r.undated.map((i) => i.amountCents).sort()).toEqual([3_000, 7_000]);
    expect(r.totalCents).toBe(20_000);
    expect(r.incomplete).toBe(false);
  });

  it("planos substituídos e canceladas não entram; sem duplicação com saldo da dívida", () => {
    const s = snap(
      [d("d1", "Renegociada", 30_000)],
      [
        p("old", "d1", 1, "2026-12-10", 30_000, {
          planState: "superseded",
          version: 1,
        }),
        p("old2", "d1", 2, "2026-12-11", 30_000, {
          planState: "Substituído",
          version: 1,
        }),
        p("new", "d1", 1, "2026-12-12", 30_000, { version: 2 }),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.totalCents).toBe(30_000);
    expect(r.months[0].items).toHaveLength(1);
    expect(r.incomplete).toBe(false);
  });

  it("isola pessoas e nunca soma o grupo informativo", () => {
    const s = snap(
      [d("d1", "A", 10_000), d("d2", "B", 99_000, {}, "pb")],
      [
        p("i1", "d1", 1, "2026-12-10", 10_000),
        p("i2", "d2", 1, "2026-12-10", 99_000, {}, "pb"),
      ],
    );
    s.debtGroups = [
      {
        id: "g1",
        activeAgreementId: null,
        personId: "pa",
        name: "Grupo",
        kind: "informativo",
        balanceCents: 109_000,
        originalCents: null,
        receivedCents: null,
        overdueCents: null,
        undatedCents: null,
        scheduledCents: null,
      },
    ];
    expect(build(s, { kind: "all" }).totalCents).toBe(10_000);
    expect(build(s, { kind: "all" }, "pb").totalCents).toBe(99_000);
  });

  it("nulos e divergências marcam o total como parcial, sem inventar valores", () => {
    const nul = snap([d("d1", "Nulo", null)], []);
    const rn = build(nul, { kind: "all" });
    expect(rn.incomplete).toBe(true);
    expect(rn.warnings[0].kind).toBe("unknown");
    expect(rn.totalCents).toBe(0);

    const div = snap(
      [d("d1", "Diverge", 50_000)],
      [p("i1", "d1", 1, "2026-12-10", 20_000)],
    );
    const rd = build(div, { kind: "all" });
    expect(rd.totalCents).toBe(20_000);
    expect(rd.incomplete).toBe(true);
    expect(rd.warnings[0].kind).toBe("divergent");

    const unplaced = snap(
      [d("d1", "Sem detalhe", 9_000, { scheduledCents: 9_000 })],
      [],
    );
    expect(build(unplaced, { kind: "all" }).warnings[0].kind).toBe("unplaced");

    const nullInst = snap(
      [d("d1", "X", 10_000)],
      [p("i1", "d1", 1, "2026-12-10", null)],
    );
    expect(build(nullInst, { kind: "all" }).incomplete).toBe(true);
  });

  it("atraso sem parcelas detalhadas vai para atraso anterior sem data", () => {
    const s = snap(
      [d("d1", "Atraso legado", 8_000, { overdueCents: 8_000 })],
      [],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.overdue.map((i) => [i.amountCents, i.dueDate])).toEqual([
      [8_000, null],
    ]);
    expect(r.incomplete).toBe(false);
  });

  it("saldo vazio e dívida quitada com parcela positiva divergente", () => {
    expect(build(snap([], []), { kind: "all" }).isEmpty).toBe(true);
    const s = snap(
      [d("d1", "Quitada", 0)],
      [p("i1", "d1", 1, "2026-12-10", 5_000)],
    );
    const r = build(s, { kind: "all" });
    expect(r.isEmpty).toBe(true);
    expect(r.warnings[0].kind).toBe("divergent");
  });

  it("lista meses do seletor com mês atual e meses datados", () => {
    const s = snap(
      [d("d1", "P", 20_000)],
      [p("i1", "d1", 1, "2027-03-10", 10_000), p("i2", "d1", 2, null, 10_000)],
    );
    expect(summaryMonths(s, "pa", TODAY)).toEqual(["2026-12", "2027-03"]);
  });
});

describe("resumo de débitos: datas aproximadas e competência", () => {
  it("aproximada do mês atual não entra em próximos meses; passada continua visível", () => {
    const s = snap(
      [
        d("d1", "Atual", 10_000),
        d("d2", "Antiga", 4_000),
        d("d3", "Futura", 2_000),
      ],
      [
        p("i1", "d1", 1, "2026-12-20", 10_000, {
          datePrecision: "approximate",
        }),
        p("i2", "d2", 1, "2026-10-15", 4_000, { datePrecision: "approximate" }),
        p("i3", "d3", 1, "2027-02-15", 2_000, { datePrecision: "approximate" }),
      ],
    );
    const next = build(s, { kind: "next" });
    expect(next.approximate.map((i) => i.debtId).sort()).toEqual(["d2", "d3"]);
    const jan = build(s, { kind: "month", month: "2027-01" });
    expect(jan.approximate.map((i) => i.debtId)).toEqual(["d2"]);
    const now = build(s, { kind: "thisMonth" });
    expect(now.approximate.map((i) => i.debtId).sort()).toEqual(["d1", "d2"]);
  });
});
