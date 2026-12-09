import { describe, expect, it } from "vitest";
import { buildDebtSummary, summaryMonths } from "../copy/debt-summary-model";
import { planStateOf } from "../../../domain/plan-state";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

type Period = Parameters<typeof buildDebtSummary>[2];
const build = (
  s: ReturnType<typeof snap>,
  period: Period,
  others = false,
  who = "pa",
) => buildDebtSummary(s, who, period, TODAY, others);

/** Synthetic scenario from the audit: December 350, earlier overdue 200, no due date 100. */
const audit = () =>
  snap(
    [
      d("d1", "Parcela de equipamento", 35_000),
      d("d2", "Atraso antigo", 20_000),
      d("d3", "Sem prazo", 10_000, { undatedCents: 10_000 }),
    ],
    [
      p("i1", "d1", 1, "2026-12-20", 35_000),
      p("i2", "d2", 1, "2026-10-10", 20_000),
    ],
  );

describe("P0 semântica do período", () => {
  it("este mês: padrão estrito de R$350; outras pendências opcionais somam 300 e o combinado 650", () => {
    const r = build(audit(), { kind: "thisMonth" });
    expect(r.confirmedCents).toBe(35_000);
    expect(r.combinedCents).toBe(35_000);
    expect(r.othersCents).toBe(0);
    expect(r.othersAvailable).toBe(true);
    expect(r.others.overdue).toHaveLength(0);
    const on = build(audit(), { kind: "thisMonth" }, true);
    expect(on.confirmedCents).toBe(35_000);
    expect(on.othersCents).toBe(30_000);
    expect(on.combinedCents).toBe(65_000);
    expect(on.others.overdue.map((i) => i.amountCents)).toEqual([20_000]);
    expect(on.others.undated.map((i) => i.amountCents)).toEqual([10_000]);
  });

  it("todos em aberto: 650 sem duplicação, outras pendências sempre incluídas", () => {
    const r = build(audit(), { kind: "all" });
    expect(r.combinedCents).toBe(65_000);
    expect(r.includeOthers).toBe(true);
    expect(build(audit(), { kind: "all" }, false).combinedCents).toBe(65_000);
  });

  it("próximos meses não inclui o mês atual ainda não vencido; atraso do mês atual vira outra pendência", () => {
    const s = snap(
      [d("d1", "Plano", 75_000), d("d2", "Vencida", 5_000)],
      [
        p("i1", "d1", 1, "2026-12-10", 25_000),
        p("i2", "d1", 2, "2027-01-10", 25_000),
        p("i3", "d1", 3, "2027-02-10", 25_000),
        p("i4", "d2", 1, "2026-12-05", 5_000),
      ],
    );
    const r = build(s, { kind: "next" });
    expect(r.months.map((m) => m.month)).toEqual(["2027-01", "2027-02"]);
    expect(r.confirmedCents).toBe(50_000);
    expect(r.othersAvailable).toBe(true);
    expect(
      build(s, { kind: "next" }, true).others.overdue.map((i) => i.debtId),
    ).toEqual(["d2"]);
    expect(build(s, { kind: "next" }, true).combinedCents).toBe(55_000);
  });

  it("mês específico: só a competência escolhida; mês atual não vencido fica de fora", () => {
    const s = snap(
      [d("d1", "Plano", 50_000)],
      [
        p("i1", "d1", 1, "2026-12-20", 25_000),
        p("i2", "d1", 2, "2027-01-10", 25_000),
      ],
    );
    const jan = build(s, { kind: "month", month: "2027-01" }, true);
    expect(jan.confirmedCents).toBe(25_000);
    expect(jan.othersCents).toBe(0);
    expect(jan.combinedCents).toBe(25_000);
  });

  it("parcela de R$250 de dívida de R$1.000 aparece como R$250, nunca o saldo integral", () => {
    const s = snap(
      [d("d1", "Equipamento", 100_000)],
      [
        ["i1", "2026-12-10"],
        ["i2", "2027-01-10"],
        ["i3", "2027-02-10"],
        ["i4", "2027-03-10"],
      ].map(([id, due], n) => p(id, "d1", n + 1, due, 25_000)),
    );
    expect(build(s, { kind: "thisMonth" }).confirmedCents).toBe(25_000);
  });

  it("datas aproximadas da competência ficam em estimado, fora do confirmado", () => {
    const s = snap(
      [
        d("d1", "Confirmada", 10_000),
        d("d2", "Aprox", 4_000),
        d("d3", "Aprox futura", 2_000),
        d("d4", "Aprox antiga", 1_000),
      ],
      [
        p("i1", "d1", 1, "2026-12-15", 10_000),
        p("i2", "d2", 1, "2026-12-20", 4_000, {
          datePrecision: "approximate",
          forecastKind: null,
        }),
        p("i3", "d3", 1, "2027-02-15", 2_000, {
          datePrecision: "approximate",
          forecastKind: null,
        }),
        p("i4", "d4", 1, "2026-10-15", 1_000, {
          datePrecision: "approximate",
          forecastKind: null,
        }),
      ],
    );
    const r = build(s, { kind: "thisMonth" }, true);
    expect(r.confirmedCents).toBe(10_000);
    expect(r.estimatedCents).toBe(4_000);
    expect(r.others.approximate.map((i) => i.debtId)).toEqual(["d4"]);
    expect(r.combinedCents).toBe(15_000);
    const next = build(s, { kind: "next" });
    expect(next.estimated.map((i) => i.debtId)).toEqual(["d3"]);
    expect(next.confirmedCents).toBe(0);
    expect(build(s, { kind: "all" }).combinedCents).toBe(17_000);
  });

  it("pagamento parcial usa saldo da parcela; quitada sai; sem duplicação entre seções", () => {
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
    const r = build(s, { kind: "all" });
    expect(r.combinedCents).toBe(15_000);
    expect(r.months.flatMap((m) => m.items)).toHaveLength(1);
  });
});

describe("P0 conciliação e estados do plano", () => {
  it("reconhece só valores canônicos exatos, sem prefixos", () => {
    const st = (planState: string | null) => planStateOf({ planState });
    expect(st("active")).toBe("active");
    expect(st("Ativo")).toBe("active");
    expect(st("superseded")).toBe("inactive");
    expect(st("Substituída")).toBe("inactive");
    expect(st("Cancelado")).toBe("inactive");
    expect(st("activeish")).toBe("unknown");
    expect(st("cancelamento solicitado")).toBe("unknown");
    expect(st("Ativo parcialmente")).toBe("unknown");
    expect(st("")).toBe("unknown");
    expect(st(null)).toBe("unknown");
  });

  it("estado desconhecido isola a obrigação (não assume ativo nem quitado)", () => {
    const s = snap(
      [d("d1", "Estado novo", 30_000), d("d2", "Ok", 5_000)],
      [
        p("i1", "d1", 1, "2026-12-10", 30_000, { planState: "Vigente" }),
        p("i2", "d2", 1, "2026-12-10", 5_000),
      ],
    );
    const r = build(s, { kind: "all" });
    expect(r.combinedCents).toBe(5_000);
    expect(r.kind).toBe("partial");
    expect(r.copyable).toBe(false);
    expect(r.warnings).toEqual([{ kind: "unknownState", debtId: "d1" }]);
  });

  it("renegociação: plano substituído/cancelado ignorado, versão ativa conciliada", () => {
    const s = snap(
      [d("d1", "Renegociada", 30_000)],
      [
        p("o1", "d1", 1, "2026-12-10", 30_000, {
          planState: "superseded",
          version: 1,
        }),
        p("o2", "d1", 2, "2026-12-11", 30_000, {
          planState: "Substituído",
          version: 1,
        }),
        p("o3", "d1", 3, "2026-12-11", 30_000, {
          planState: "Cancelado",
          version: 1,
        }),
        p("n1", "d1", 1, "2026-12-12", 30_000, { version: 2 }),
      ],
    );
    const r = build(s, { kind: "thisMonth" });
    expect(r.confirmedCents).toBe(30_000);
    expect(r.kind).toBe("ok");
    expect(r.copyable).toBe(true);
  });

  it("versões ativas coexistentes (soma maior que o saldo) isolam a obrigação inteira", () => {
    const s = snap(
      [d("d1", "Duplicada", 30_000), d("d2", "Ok", 1_000)],
      [
        p("a1", "d1", 1, "2026-12-10", 30_000, { version: 1 }),
        p("a2", "d1", 1, "2026-12-12", 30_000, { version: 2 }),
        p("b1", "d2", 1, "2026-12-10", 1_000),
      ],
    );
    const r = build(s, { kind: "all" });
    expect(r.combinedCents).toBe(1_000);
    expect(r.warnings).toEqual([{ kind: "divergent", debtId: "d1" }]);
    expect(r.copyable).toBe(false);
  });

  it("soma menor que o saldo também isola; nada é rateado nem limitado", () => {
    const s = snap(
      [d("d1", "Falta", 50_000)],
      [p("i1", "d1", 1, "2026-12-10", 20_000)],
    );
    const r = build(s, { kind: "all" });
    expect(r.combinedCents).toBe(0);
    expect(r.kind).toBe("indeterminate");
    expect(r.months).toHaveLength(0);
  });

  it("parcela de saldo nulo ou negativo isola; dívida quitada com parcela positiva é divergente", () => {
    const nul = snap(
      [d("d1", "X", 10_000)],
      [p("i1", "d1", 1, "2026-12-10", null)],
    );
    expect(build(nul, { kind: "all" }).warnings[0].kind).toBe("unknown");
    const neg = snap(
      [d("d1", "X", 10_000)],
      [
        p("i1", "d1", 1, "2026-12-10", -500),
        p("i2", "d1", 2, "2027-01-10", 10_500),
      ],
    );
    expect(build(neg, { kind: "all" }).warnings[0].kind).toBe("divergent");
    const paid = snap(
      [d("d1", "Quitada", 0)],
      [p("i1", "d1", 1, "2026-12-10", 5_000)],
    );
    const r = build(paid, { kind: "all" });
    expect(r.kind).toBe("indeterminate");
    expect(r.warnings[0].kind).toBe("divergent");
  });

  it("saldo nulo sem itens é indeterminado, nunca vazio", () => {
    const r = build(snap([d("d1", "Nulo", null)], []), { kind: "all" });
    expect(r.kind).toBe("indeterminate");
    expect(r.copyable).toBe(false);
  });

  it("saldo sem detalhe: só vale se atraso+sem prazo explicam o saldo; senão isola", () => {
    const ok = snap(
      [d("d1", "Legado", 8_000, { overdueCents: 5_000, undatedCents: 3_000 })],
      [],
    );
    const r = build(ok, { kind: "thisMonth" }, true);
    expect(r.others.overdue.map((i) => [i.amountCents, i.dueDate])).toEqual([
      [5_000, null],
    ]);
    expect(r.others.undated.map((i) => i.amountCents)).toEqual([3_000]);
    expect(r.kind).toBe("ok");
    const bad = snap(
      [d("d1", "Programado", 9_000, { scheduledCents: 9_000 })],
      [],
    );
    expect(build(bad, { kind: "all" }).warnings[0].kind).toBe("unplaced");
    const mismatch = snap(
      [d("d1", "Parte", 9_000, { undatedCents: 4_000 })],
      [],
    );
    expect(build(mismatch, { kind: "all" }).kind).toBe("indeterminate");
  });

  it("estados vazios: vazio legítimo, recorte vazio e isolamento entre pessoas/grupos", () => {
    expect(build(snap([], []), { kind: "all" }).kind).toBe("empty");
    const s = snap(
      [d("d1", "A", 10_000), d("d2", "B", 99_000, {}, "pb")],
      [
        p("i1", "d1", 1, "2027-03-10", 10_000),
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
    expect(build(s, { kind: "thisMonth" }).kind).toBe("emptyPeriod");
    expect(build(s, { kind: "all" }).combinedCents).toBe(10_000);
    expect(build(s, { kind: "all" }, false, "pb").combinedCents).toBe(99_000);
  });

  it("lista meses do seletor com mês atual e meses datados", () => {
    const s = snap(
      [d("d1", "P", 20_000)],
      [
        p("i1", "d1", 1, "2027-03-10", 10_000),
        p("i2", "d1", 2, null, 10_000, {
          datePrecision: "none",
          forecastKind: null,
        }),
      ],
    );
    expect(summaryMonths(s, "pa", TODAY)).toEqual(["2026-12", "2027-03"]);
  });

  it("mês passado escolhido: atraso posterior ao mês vira outra pendência, nunca some", () => {
    const s = snap(
      [d("d1", "Nov", 20_000), d("d2", "Out", 10_000)],
      [
        p("i1", "d1", 1, "2026-11-10", 20_000),
        p("i2", "d2", 1, "2026-10-10", 10_000),
      ],
    );
    const oct = build(s, { kind: "month", month: "2026-10" }, true);
    expect(oct.confirmedCents).toBe(10_000);
    expect(oct.othersCents).toBe(20_000);
    expect(oct.combinedCents).toBe(30_000);
    const only = snap(
      [d("d1", "Nov", 20_000)],
      [p("i1", "d1", 1, "2026-11-10", 20_000)],
    );
    const r = build(only, { kind: "month", month: "2026-10" });
    expect(r.kind).toBe("emptyPeriod");
    expect(r.othersAvailable).toBe(true);
  });

  it("plano ativo todo pago com saldo da dívida > 0 é divergente, não usa o detalhamento da dívida", () => {
    const s = snap(
      [d("d1", "Pago no plano", 10_000, { undatedCents: 10_000 })],
      [p("i1", "d1", 1, "2026-11-10", 0)],
    );
    const r = build(s, { kind: "all" });
    expect(r.kind).toBe("indeterminate");
    expect(r.warnings).toEqual([{ kind: "divergent", debtId: "d1" }]);
  });

  it("parcela ativa com status cancelado/substituído é conflito: isola a obrigação", () => {
    const s = snap(
      [d("d1", "Conflito", 5_000)],
      [p("i1", "d1", 1, "2026-12-10", 5_000, { status: "Cancelada" })],
    );
    const r = build(s, { kind: "all" });
    expect(r.warnings).toEqual([{ kind: "unknownState", debtId: "d1" }]);
    expect(r.combinedCents).toBe(0);
  });

  it("saldo negativo e vencimento malformado não viram vazio nem sem prazo", () => {
    const neg = snap([d("d1", "Credito", -500)], []);
    expect(build(neg, { kind: "all" }).kind).toBe("indeterminate");
    const bad = snap(
      [d("d1", "Data ruim", 1_000)],
      [p("i1", "d1", 1, "10/12/2026", 1_000)],
    );
    const r = build(bad, { kind: "all" }, true);
    expect(r.kind).toBe("indeterminate");
    expect(r.others.undated).toHaveLength(0);
  });
});
