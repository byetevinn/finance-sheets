import { describe, expect, it } from "vitest";
import { buildDebtSummary } from "../copy/debt-summary-model";
import { formatDebtSummary } from "../copy/debt-summary-format";
import { classifyDue } from "../copy/due-classification";
import { planStateOf } from "../../../domain/plan-state";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

/** Vocabulary observed in production (#120, categories only): the three real pairs. */
const CONFIRMED = {
  forecastKind: "Vencimento confirmado",
  datePrecision: "Exata",
};
const APPROX = {
  forecastKind: "Previsão aproximada",
  datePrecision: "Aproximada",
};
const MONTHLY = {
  forecastKind: "Mínimo mensal flexível",
  datePrecision: "Somente mês",
};
const c = (dueDate: string | null, pair: typeof CONFIRMED) =>
  classifyDue({ dueDate, ...pair });

describe("#120: vocabulário real da planilha", () => {
  it("mapeia os três pares observados, com caixa e acentos normalizados", () => {
    expect(c("2026-12-10", CONFIRMED)).toEqual({
      kind: "confirmed",
      dueDate: "2026-12-10",
    });
    expect(c("2026-12-20", APPROX)).toEqual({
      kind: "approximate",
      dueDate: "2026-12-20",
    });
    expect(c("2026-12-31", MONTHLY)).toEqual({
      kind: "monthly",
      dueDate: "2026-12-31",
    });
    expect(
      c("2026-12-31", {
        forecastKind: "MINIMO MENSAL FLEXIVEL",
        datePrecision: " somente MES ",
      }),
    ).toEqual({ kind: "monthly", dueDate: "2026-12-31" });
    expect(planStateOf({ planState: "Ativa" })).toBe("active");
  });

  it("preserva os aliases canônicos em inglês", () => {
    const e = (date: string | null, precision: string, nature: string | null) =>
      classifyDue({
        dueDate: date,
        datePrecision: precision,
        forecastKind: nature,
      });
    expect(e("2026-12-10", "exact", "confirmed").kind).toBe("confirmed");
    expect(e("2026-12-10", "approximate", null).kind).toBe("approximate");
    expect(e(null, "flexible", "flexible").kind).toBe("flexible");
    expect(e(null, "none", null).kind).toBe("none");
  });

  it("rejeita combinações contraditórias, desconhecidas e datas inventadas", () => {
    const bad = (
      date: string | null,
      nature: string | null,
      precision: string | null,
    ) =>
      classifyDue({
        dueDate: date,
        datePrecision: precision,
        forecastKind: nature,
      });
    const day = "2026-12-31";
    expect(bad(day, "Mínimo mensal flexível", "Exata").kind).toBe("unknown");
    expect(bad(day, "Vencimento confirmado", "Somente mês").kind).toBe(
      "unknown",
    );
    expect(bad(day, "Previsão aproximada", "Exata").kind).toBe("unknown");
    expect(bad(day, "Previsão aproximada", null).kind).toBe("unknown");
    expect(bad(day, "Vencimento confirmado", "Aproximada").kind).toBe(
      "unknown",
    );
    expect(bad(day, "Mínimo mensal flexível", null).kind).toBe("unknown");
    expect(bad(day, "flexible", "Somente mês").kind).toBe("unknown");
    expect(bad(null, "Mínimo mensal flexível", "Somente mês").kind).toBe(
      "unknown",
    );
    expect(bad(null, "Previsão aproximada", "Aproximada").kind).toBe("unknown");
    expect(
      bad("2026-02-31", "Mínimo mensal flexível", "Somente mês").kind,
    ).toBe("unknown");
    expect(bad(day, "Mínimo mensal", "Somente mês").kind).toBe("unknown"); // sem prefixo/aproximação
    expect(bad(day, "Mínimo mensal flexível", "Somente").kind).toBe("unknown");
  });
});

const rows = () =>
  snap(
    [d("d1", "Dívida X", 64_000)],
    [
      p("i1", "d1", 1, "2026-12-10", 10_000, CONFIRMED_VIEW),
      p("i2", "d1", 2, "2026-12-20", 4_000, APPROX_VIEW),
      p("i3", "d1", 3, "2026-12-31", 25_000, MONTHLY_VIEW),
      p("i4", "d1", 4, "2027-01-31", 25_000, MONTHLY_VIEW),
    ].map((i) => ({ ...i, planState: "Ativa" })),
  );
const CONFIRMED_VIEW = {
  forecastKind: CONFIRMED.forecastKind,
  datePrecision: CONFIRMED.datePrecision,
};
const APPROX_VIEW = {
  forecastKind: APPROX.forecastKind,
  datePrecision: APPROX.datePrecision,
};
const MONTHLY_VIEW = {
  forecastKind: MONTHLY.forecastKind,
  datePrecision: MONTHLY.datePrecision,
};
const text = (period: Parameters<typeof buildDebtSummary>[2], others = false) =>
  formatDebtSummary(
    buildDebtSummary(rows(), "pa", period, TODAY, others),
    "pt-BR",
    "plain",
  );

describe("#120: resumo com os três tipos", () => {
  it("este mês: confirmado, estimado e mínimo mensal em seções e subtotais próprios", () => {
    const s = buildDebtSummary(rows(), "pa", { kind: "thisMonth" }, TODAY);
    expect(s.copyable).toBe(true);
    expect([
      s.confirmedCents,
      s.estimatedCents,
      s.monthlyCents,
      s.combinedCents,
    ]).toEqual([10_000, 4_000, 25_000, 39_000]);
    const out = text({ kind: "thisMonth" });
    expect(out).toContain(
      "Mínimo mensal flexível (por competência, sem dia de vencimento) — Dezembro de 2026",
    );
    expect(out).toContain(
      "- Dívida X — R$ 250,00 (parcela 3)\nSubtotal do mínimo mensal flexível: R$ 250,00",
    );
    expect(out).toContain("Total confirmado do período R$ 100,00");
    expect(out).toContain(
      "Total combinado (confirmado + estimado + mínimo mensal flexível) R$ 390,00",
    );
    expect(out).not.toContain("31/12/2026"); // o dia técnico nunca vira vencimento
    expect(out).not.toContain("Janeiro");
  });

  it("o mínimo mensal nunca é atraso e fica fora de confirmado e de sem prazo", () => {
    const late = snap(
      [d("d1", "Dívida X", 25_000)],
      [
        p("i1", "d1", 1, "2026-10-31", 25_000, {
          ...MONTHLY_VIEW,
          planState: "Ativa",
        }),
      ],
    );
    const s = buildDebtSummary(late, "pa", { kind: "thisMonth" }, TODAY, true);
    expect(s.others.overdue).toHaveLength(0);
    expect(s.others.undated).toHaveLength(0);
    expect(s.others.monthly.map((i) => i.late)).toEqual([false]);
    const out = formatDebtSummary(s, "pt-BR", "plain");
    expect(out).toContain(
      "Mínimo mensal flexível anterior (por competência, não confirmado como atraso)",
    );
    expect(out).not.toContain("Atraso");
  });

  it("próximos meses: só o mínimo mensal, sem 'total confirmado' zerado e sem combinado", () => {
    const out = text({ kind: "next" });
    expect(out).toContain("Janeiro de 2027");
    expect(out).toContain("Subtotal do mínimo mensal flexível: R$ 250,00");
    expect(out).not.toContain("Total confirmado");
    expect(out).not.toContain("Total combinado");
    expect(out).not.toContain("Dezembro de 2026\n-");
  });

  it("todos em aberto: cada parcela aparece uma vez e o total fecha com o saldo", () => {
    const s = buildDebtSummary(rows(), "pa", { kind: "all" }, TODAY);
    expect(s.combinedCents).toBe(64_000);
    const out = text({ kind: "all" });
    expect(out.match(/Dívida X —/g)).toHaveLength(4);
    expect(out).toContain("Total em aberto (todos os saldos) R$ 640,00");
    expect(out.indexOf("Dezembro de 2026")).toBeLessThan(
      out.indexOf("Janeiro de 2027"),
    );
  });

  it("mês específico: só a competência escolhida", () => {
    const out = text({ kind: "month", month: "2027-01" });
    expect(out).toContain("Janeiro de 2027");
    expect(out).not.toContain("parcela 1");
    expect(out).not.toContain("parcela 3");
  });

  it("par desconhecido continua isolando a obrigação e bloqueando a cópia", () => {
    const s = snap(
      [d("d1", "Dívida X", 25_000)],
      [
        p("i1", "d1", 1, "2026-12-31", 25_000, {
          forecastKind: "Mínimo mensal flexível",
          datePrecision: "Exata",
          planState: "Ativa",
        }),
      ],
    );
    const r = buildDebtSummary(s, "pa", { kind: "thisMonth" }, TODAY);
    expect(r.copyable).toBe(false);
    expect(r.warnings).toEqual([{ kind: "unknownDate", debtId: "d1" }]);
    expect(r.combinedCents).toBe(0);
  });

  it("WhatsApp usa o mesmo conteúdo, com títulos em negrito", () => {
    const wa = formatDebtSummary(
      buildDebtSummary(rows(), "pa", { kind: "thisMonth" }, TODAY),
      "pt-BR",
      "whatsapp",
    );
    expect(wa).toContain(
      "*Mínimo mensal flexível (por competência, sem dia de vencimento) — Dezembro de 2026*",
    );
    expect(wa).toContain(
      "*Total combinado (confirmado + estimado + mínimo mensal flexível) R$ 390,00*",
    );
  });

  it("inglês: rótulos traduzidos e data numérica ISO", () => {
    const en = formatDebtSummary(
      buildDebtSummary(rows(), "pa", { kind: "thisMonth" }, TODAY),
      "en",
      "plain",
    );
    expect(en).toContain(
      "Flexible monthly minimum (by competence month, no due day) — December 2026",
    );
    expect(en).toContain(
      "Combined total (confirmed + estimated + flexible monthly minimum)",
    );
    expect(en).not.toContain("2026-12-31");
  });
});
