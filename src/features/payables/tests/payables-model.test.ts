import { describe, expect, it } from "vitest";
import { dueKind, isLate } from "../../../shared/lib/due-kind";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { buildPayables, NO_PAYABLE_FILTERS } from "../lib/payables-model";

describe("modelo de contas a pagar (fixture fictícia)", () => {
  const m = buildPayables(demoSnapshot, "2026-12-07");

  it("soma saldos e pagamentos por conta", () => {
    expect(m.totals).toEqual({ balanceCents: 85_000, paidCents: 30_000 });
    expect(m.rows.find((r) => r.payable.id === "a1")!.payments).toHaveLength(1);
  });

  it("separa conta com prazo, sem prazo e atrasada", () => {
    expect(m.rows.map((r) => r.bucket)).toEqual(["open", "undated"]);
    const later = buildPayables(demoSnapshot, "2027-01-01");
    expect(later.rows[0].bucket).toBe("late");
  });

  it("data aproximada ou flexível não é atraso confirmado", () => {
    expect(dueKind("2026-01-01", "approximate")).toBe("approximate");
    expect(isLate("approximate", "2026-01-01", "2026-12-07")).toBe(false);
    expect(
      isLate(dueKind("2026-01-01", "exact"), "2026-01-01", "2026-12-07"),
    ).toBe(true);
    expect(dueKind(null, "flexible")).toBe("flexible");
    expect(dueKind(null, null)).toBe("none");
  });

  it("filtra por credor, situação e mês", () => {
    expect(
      buildPayables(demoSnapshot, "2026-12-07", {
        ...NO_PAYABLE_FILTERS,
        creditorId: "p-davi",
      }).rows,
    ).toHaveLength(1);
    expect(
      buildPayables(demoSnapshot, "2026-12-07", {
        ...NO_PAYABLE_FILTERS,
        bucket: "undated",
      }).rows[0].payable.id,
    ).toBe("a2");
    expect(
      buildPayables(demoSnapshot, "2026-12-07", {
        ...NO_PAYABLE_FILTERS,
        month: "2026-11",
      }).rows.map((r) => r.payable.id),
    ).toEqual(["a1"]);
  });

  it("sinaliza pagamento a maior sem esconder", () => {
    const x = structuredClone(demoSnapshot);
    x.payables[0].balanceCents = -1_000;
    const r = buildPayables(x, "2026-12-07").rows[0];
    expect(r.overpaidCents).toBe(1_000);
    expect(r.bucket).toBe("paid");
  });
});
