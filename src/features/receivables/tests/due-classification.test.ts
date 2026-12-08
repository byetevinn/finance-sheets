import { describe, expect, it } from "vitest";
import { classifyDue, isValidIsoDate } from "../copy/due-classification";
import { buildDebtSummary } from "../copy/debt-summary-model";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const c = (
  dueDate: string | null,
  datePrecision: string | null,
  forecastKind: string | null,
) => classifyDue({ dueDate, datePrecision, forecastKind });
const D = "2026-12-20";

describe("classificação conservadora de data (precisão ≠ natureza da previsão)", () => {
  it("valores canônicos: exact(+confirmed/vazio)=confirmada; approximate=aproximada; flexible/none=sem prazo", () => {
    expect(c(D, "exact", "confirmed")).toEqual({
      kind: "confirmed",
      dueDate: D,
    });
    expect(c(D, "Exact", null)).toEqual({ kind: "confirmed", dueDate: D });
    expect(c(D, "approximate", null)).toEqual({
      kind: "approximate",
      dueDate: D,
    });
    expect(c(D, "flexible", null)).toEqual({ kind: "flexible", dueDate: null });
    expect(c(D, "flexible", "flexible")).toEqual({
      kind: "flexible",
      dueDate: null,
    });
    expect(c(null, "none", null)).toEqual({ kind: "none", dueDate: null });
    expect(c(null, null, null)).toEqual({ kind: "none", dueDate: null });
    expect(c(null, "none", "flexible")).toEqual({
      kind: "flexible",
      dueDate: null,
    });
    expect(c(null, "flexible", null)).toEqual({
      kind: "flexible",
      dueDate: null,
    });
  });

  it("data preenchida sem precisão (ou precisão 'none') nunca é presumida confirmada", () => {
    expect(c(D, null, "confirmed")).toEqual({ kind: "unknown" });
    expect(c(D, "", null)).toEqual({ kind: "unknown" });
    expect(c(D, "none", null)).toEqual({ kind: "unknown" });
  });

  it("rótulos desconhecidos (precisão ou natureza) e sem prefixo/aproximação", () => {
    for (const label of [
      "Exato",
      "confirmado",
      "exact-ish",
      "approx",
      "aproximado",
      "Somente o mês",
      "x",
    ]) {
      expect(c(D, label, null)).toEqual({ kind: "unknown" });
    }
    expect(c(D, "exact", "Fixa")).toEqual({ kind: "unknown" });
    expect(c(null, null, "estimativa")).toEqual({ kind: "unknown" });
  });

  it("combinações contraditórias são indeterminadas", () => {
    expect(c(D, "exact", "flexible")).toEqual({ kind: "unknown" });
    expect(c(D, "approximate", "flexible")).toEqual({ kind: "unknown" });
    expect(c(D, "approximate", "confirmed")).toEqual({ kind: "unknown" });
    expect(c(D, "flexible", "confirmed")).toEqual({ kind: "unknown" });
    expect(c(null, "exact", null)).toEqual({ kind: "unknown" });
    expect(c(null, "approximate", null)).toEqual({ kind: "unknown" });
    expect(c(null, "none", "confirmed")).toEqual({ kind: "unknown" });
  });

  it("data inexistente ou malformada é indeterminada", () => {
    for (const bad of [
      "2026-02-31",
      "2026-13-01",
      "10/12/2026",
      "2026-1-5",
      "abc",
      "2026-12-20T10:00",
    ])
      expect(c(bad, "exact", null)).toEqual({ kind: "unknown" });
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    expect(isValidIsoDate("2027-02-29")).toBe(false);
  });
});

describe("integração: isolamento e totais", () => {
  const run = (
    s: ReturnType<typeof snap>,
    period = { kind: "all" } as Parameters<typeof buildDebtSummary>[2],
    others = false,
  ) => buildDebtSummary(s, "pa", period, TODAY, others);

  it("precisão desconhecida isola a obrigação, bloqueia a cópia e não entra em nenhum total", () => {
    const s = snap(
      [d("d1", "Rótulo novo", 10_000), d("d2", "Ok", 5_000)],
      [
        p("i1", "d1", 1, "2026-12-10", 10_000, { datePrecision: "Exato" }),
        p("i2", "d2", 1, "2026-12-10", 5_000),
      ],
    );
    const r = run(s);
    expect(r.combinedCents).toBe(5_000);
    expect(r.copyable).toBe(false);
    expect(r.warnings).toEqual([{ kind: "unknownDate", debtId: "d1" }]);
  });

  it("recortes: confirmada, aproximada (estimado) e flexível (sem prazo) em seções próprias; todos soma sem duplicar", () => {
    const s = snap(
      [
        d("d1", "Conf", 10_000),
        d("d2", "Aprox", 4_000),
        d("d3", "Flex", 3_000),
        d("d4", "Atraso", 2_000),
      ],
      [
        p("i1", "d1", 1, "2026-12-15", 10_000),
        p("i2", "d2", 1, "2026-12-20", 4_000, {
          datePrecision: "approximate",
          forecastKind: null,
        }),
        p("i3", "d3", 1, "2026-12-22", 3_000, {
          datePrecision: "flexible",
          forecastKind: "flexible",
        }),
        p("i4", "d4", 1, "2026-10-10", 2_000),
      ],
    );
    const month = run(s, { kind: "thisMonth" }, true);
    expect(month.confirmedCents).toBe(10_000);
    expect(month.estimatedCents).toBe(4_000);
    expect(month.others.undated.map((i) => i.amountCents)).toEqual([3_000]);
    expect(month.others.undated[0].dueDate).toBeNull();
    expect(month.othersCents).toBe(5_000);
    expect(month.combinedCents).toBe(19_000);
    expect(run(s).combinedCents).toBe(19_000);
  });
});

describe("fallback de dívida sem parcelas detalhadas", () => {
  const one = (
    balance: number | null,
    o: number | null,
    u: number | null,
    pr: number | null,
  ) =>
    buildDebtSummary(
      snap(
        [
          d("d1", "Legado", balance, {
            overdueCents: o,
            undatedCents: u,
            scheduledCents: pr,
          }),
        ],
        [],
      ),
      "pa",
      { kind: "all" },
      TODAY,
    );

  it("componentes negativos são rejeitados mesmo que a soma feche (o=-100, u=600, saldo 500)", () => {
    for (const r of [
      one(50_000, -10_000, 60_000, 0),
      one(50_000, 60_000, -10_000, 0),
    ]) {
      expect(r.kind).toBe("indeterminate");
      expect(r.combinedCents).toBe(0);
      expect(r.warnings).toEqual([{ kind: "unplaced", debtId: "d1" }]);
      expect(r.copyable).toBe(false);
    }
  });

  it("p>0 e p<0 isolam; nulos isolam; soma acima/abaixo isola", () => {
    expect(one(5_000, 0, 4_000, 1_000).kind).toBe("indeterminate");
    expect(one(5_000, 0, 6_000, -1_000).kind).toBe("indeterminate");
    expect(one(5_000, null, 5_000, 0).kind).toBe("indeterminate");
    expect(one(5_000, 0, 5_000, null).kind).toBe("indeterminate");
    expect(one(5_000, 2_000, 4_000, 0).kind).toBe("indeterminate");
    expect(one(5_000, 1_000, 2_000, 0).kind).toBe("indeterminate");
    expect(one(null, 0, 0, 0).kind).toBe("indeterminate");
    expect(one(-500, 0, 0, 0).kind).toBe("indeterminate");
  });

  it("valores inválidos (fracionário, não seguro) isolam", () => {
    expect(one(5_000.5, 0, 5_000.5, 0).kind).toBe("indeterminate");
    expect(one(5_000, 0, 5_000, Number.NaN).kind).toBe("indeterminate");
  });

  it("zero real e decomposição positiva exata são aceitos", () => {
    const a = one(5_000, 0, 5_000, 0);
    expect(a.kind).toBe("ok");
    expect(a.combinedCents).toBe(5_000);
    const b = one(5_000, 5_000, 0, 0);
    expect(b.combinedCents).toBe(5_000);
    const c = one(5_000, 2_000, 3_000, 0);
    expect(c.combinedCents).toBe(5_000);
  });
});

describe("invariantes: versões de plano e duplicidade", () => {
  const run = (s: ReturnType<typeof snap>) =>
    buildDebtSummary(s, "pa", { kind: "all" }, TODAY);
  it("parcelas positivas de duas versões ativas isolam, mesmo com soma igual ao saldo", () => {
    const s = snap(
      [d("d1", "Versões", 20_000)],
      [
        p("a", "d1", 1, "2026-12-10", 10_000, { version: 1 }),
        p("b", "d1", 1, "2027-01-10", 10_000, { version: 2 }),
      ],
    );
    const r = run(s);
    expect(r.kind).toBe("indeterminate");
    expect(r.warnings).toEqual([{ kind: "divergent", debtId: "d1" }]);
  });
  it("linha duplicada (mesma versão e número) isola mesmo com saldo inflado", () => {
    const s = snap(
      [d("d1", "Duplicada", 20_000)],
      [
        p("a", "d1", 1, "2026-12-10", 10_000),
        p("b", "d1", 1, "2026-12-10", 10_000),
      ],
    );
    expect(run(s).warnings).toEqual([{ kind: "divergent", debtId: "d1" }]);
  });
  it("mesma versão com números distintos continua válida", () => {
    const s = snap(
      [d("d1", "Plano", 20_000)],
      [
        p("a", "d1", 1, "2026-12-10", 10_000),
        p("b", "d1", 2, "2027-01-10", 10_000),
      ],
    );
    expect(run(s).kind).toBe("ok");
  });
  it("cópia com saldo zero também é duplicata; linhas sem número não são comparadas", () => {
    const dup = snap(
      [d("d1", "Dup", 10_000)],
      [p("a", "d1", 1, "2026-12-10", 10_000), p("b", "d1", 1, "2026-12-10", 0)],
    );
    expect(run(dup).warnings).toEqual([{ kind: "divergent", debtId: "d1" }]);
    const legacy = snap(
      [d("d1", "Legado", 20_000)],
      [
        p("a", "d1", null as unknown as number, "2026-12-10", 10_000),
        p("b", "d1", null as unknown as number, "2027-01-10", 10_000),
      ],
    );
    expect(run(legacy).kind).toBe("ok");
  });
});
