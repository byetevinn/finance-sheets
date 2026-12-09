import { describe, expect, it } from "vitest";
import { generateCopyText } from "../copy/copy-text";
import { isLegacyLayout, PRESETS, PRESET_ORDER } from "../copy/copy-options";
import { buildDebtSummary } from "../copy/debt-summary-model";
import { planProgress } from "../copy/plan-progress";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const WA = PRESETS.month.options;
type Kind = "thisMonth" | "next" | "all";
const build = (s: ReturnType<typeof snap>, kind: Kind, others = false) =>
  buildDebtSummary(s, "pa", { kind }, TODAY, others);
const plansOf = (s: ReturnType<typeof snap>, ...ids: string[]) =>
  new Map(ids.map((id) => [id, planProgress(s, id)] as const));
const gen = (s: ReturnType<typeof snap>, kind: Kind, o = {}, others = false) =>
  generateCopyText(
    build(s, kind, others),
    "pt-BR",
    { ...WA, ...o },
    plansOf(s, "d1"),
    TODAY,
  );

/**
 * Renegotiated debt: plan v1 (superseded/cancelled rows, with stale open balances and the SAME
 * numbers) was replaced by plan v2. Only v2 counts. v2: #1 paid, #2 partial (R$30 of R$100
 * received), #3–#4 open, so the registered debt balance is 70 + 100 + 100 = R$270.
 */
const v2 = (n: number, due: string, received: number, balance: number) =>
  p(`v2-${n}`, "d1", n, due, balance, {
    version: 2,
    expectedCents: 10_000,
    receivedCents: received,
  });
const replanned = snap(
  [d("d1", "Acordo renegociado", 27_000)],
  [
    p("v1-1", "d1", 1, "2026-10-10", 10_000, {
      version: 1,
      planState: "superseded",
      expectedCents: 10_000,
    }),
    p("v1-2", "d1", 2, "2026-11-10", 10_000, {
      version: 1,
      planState: "cancelado",
      expectedCents: 10_000,
    }),
    p("v1-3", "d1", 3, "2026-12-10", 10_000, {
      version: 1,
      planState: "substituída",
      expectedCents: 10_000,
    }),
    v2(1, "2026-11-10", 10_000, 0),
    v2(2, "2026-12-10", 3_000, 7_000),
    v2(3, "2027-01-10", 0, 10_000),
    v2(4, "2027-02-10", 0, 10_000),
  ],
);

describe("renegociação e substituição no gerador compactado", () => {
  it("os presets usam o gerador novo (nenhum é o layout original)", () => {
    for (const id of PRESET_ORDER)
      expect(isLegacyLayout(PRESETS[id].options)).toBe(false);
  });

  it("só o plano vigente conta: progresso, saldo e linhas ignoram versão substituída/cancelada", () => {
    expect(planProgress(replanned, "d1")).toEqual({
      total: 4,
      paid: 1,
      partial: 1,
      open: 2,
      originalCents: 40_000,
      paidCents: 13_000,
      remainingCents: 27_000,
    });
    const all = gen(replanned, "all", { showProgress: true });
    expect(all).toContain("R$ 270,00");
    expect(all).toContain(
      "1 de 4 parcelas pagas, 1 parcial, pago R$ 130,00 de R$ 400,00",
    );
    // Os R$ 300 das linhas substituídas/canceladas nunca entram.
    expect(all).not.toContain("R$ 570,00");
    expect(all).not.toContain("R$ 300,00");
  });

  it("sem dupla contagem: recortes mês + próximos reconciliam com o saldo, em centavos", () => {
    const month = build(replanned, "thisMonth");
    const next = build(replanned, "next");
    expect(month.confirmedCents).toBe(7_000); // só a parcela 2 de dezembro (saldo, não valor original)
    expect(next.confirmedCents).toBe(20_000); // 3 e 4
    expect(month.confirmedCents + next.confirmedCents).toBe(27_000);
    expect(build(replanned, "all").combinedCents).toBe(27_000);
    // recorte mensal nunca vira saldo total da dívida
    expect(gen(replanned, "thisMonth")).toContain(
      "• Acordo renegociado — R$ 70,00 (parcela 2/4)",
    );
    expect(gen(replanned, "thisMonth")).not.toContain("R$ 270,00");
  });

  it("faixa de parcelas iguais só no plano vigente; valor diferente (a parcial) fica à parte", () => {
    expect(gen(replanned, "all", { showDue: false })).toContain(
      "(parcela 2/4; parcelas 3–4/4 R$ 100,00 cada)",
    );
  });

  it("progresso não é inferido: plano renegociado que não começa na parcela 1 não mostra x/y", () => {
    const partialPlan = snap(
      [d("d1", "Renegociada sem histórico", 20_000)],
      [
        p("a", "d1", 3, "2027-01-10", 10_000, {
          version: 2,
          expectedCents: 10_000,
        }),
        p("b", "d1", 4, "2027-02-10", 10_000, {
          version: 2,
          expectedCents: 10_000,
        }),
      ],
    );
    expect(planProgress(partialPlan, "d1")).toBeNull();
    const text = gen(partialPlan, "all", { showProgress: true });
    expect(text).not.toMatch(/\d\/4|parcelas pagas/);
    expect(text).toContain("R$ 200,00");
  });

  it("duas versões ativas ao mesmo tempo isolam a obrigação: cópia bloqueada, sem progresso", () => {
    const both = snap(
      [d("d1", "Versões conflitantes", 20_000)],
      [
        p("a", "d1", 1, "2026-12-10", 10_000, {
          version: 1,
          expectedCents: 10_000,
        }),
        p("b", "d1", 1, "2027-01-10", 10_000, {
          version: 2,
          expectedCents: 10_000,
        }),
      ],
    );
    const sm = build(both, "all");
    expect(sm.copyable).toBe(false);
    expect(planProgress(both, "d1")).toBeNull();
  });

  it("plano vigente que não fecha com o saldo da dívida bloqueia a cópia (sem falso total)", () => {
    const off = snap(
      [d("d1", "Divergente", 27_000)],
      [
        p("v1", "d1", 1, "2026-12-10", 99_000, {
          version: 1,
          planState: "superseded",
          expectedCents: 99_000,
        }),
        v2(1, "2026-12-10", 0, 10_000),
        v2(2, "2027-01-10", 0, 10_000),
      ],
    );
    const sm = build(off, "all");
    expect(sm.copyable).toBe(false);
    expect(sm.warnings.map((w) => w.kind)).toContain("divergent");
  });

  it("parcial + atrasada de outra dívida: naturezas separadas e total reconciliado", () => {
    const mixed = snap(
      [d("d1", "Acordo renegociado", 27_000), d("d2", "Atrasada", 5_000)],
      [...replanned.installments, p("late", "d2", 1, "2026-10-01", 5_000)],
    );
    const text = gen(mixed, "thisMonth", {}, true);
    expect(text).toContain("• Atrasada — R$ 50,00 (em atraso)");
    expect(text).toContain(
      "• Acordo renegociado — R$ 70,00 (confirmado, parcela 2/4)",
    );
    expect(text).toContain(
      "Total combinado (em atraso + confirmado) R$ 120,00",
    );
    expect(build(mixed, "thisMonth", true).combinedCents).toBe(12_000);
  });
});
