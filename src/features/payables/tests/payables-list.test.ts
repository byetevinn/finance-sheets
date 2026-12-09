import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import {
  NO_PAYABLE_FILTERS,
  buildPayables,
  hasActivePayableFilters,
} from "../lib/payables-model";
import { groupPayables, sortPayables } from "../lib/payables-organize";

const TODAY = "2026-12-09";
const all = buildPayables(demoSnapshot, TODAY);
const ids = (rows: { payable: { id: string } }[]) =>
  rows.map((r) => r.payable.id);

describe("lista de contas a pagar: busca, avançados, ordenação e grupos", () => {
  it("busca por descrição ou credor; recorte muda totais, universo não", () => {
    const cut = buildPayables(demoSnapshot, TODAY, {
      ...NO_PAYABLE_FILTERS,
      query: "aluguel",
    });
    expect(ids(cut.rows)).toEqual(["a1"]);
    expect(cut.allCount).toBe(all.allCount);
    expect(cut.totals.balanceCents).toBe(60_000);
    expect(hasActivePayableFilters({ ...NO_PAYABLE_FILTERS, query: "x" })).toBe(
      true,
    );
    expect(
      ids(
        buildPayables(demoSnapshot, TODAY, {
          ...NO_PAYABLE_FILTERS,
          query: "davi",
        }).rows,
      ),
    ).toEqual(["a2"]);
  });

  it("faixa de saldo e origem", () => {
    const big = buildPayables(demoSnapshot, TODAY, {
      ...NO_PAYABLE_FILTERS,
      min: "500",
    });
    expect(ids(big.rows)).toEqual(["a1"]);
    const ev = buildPayables(demoSnapshot, TODAY, {
      ...NO_PAYABLE_FILTERS,
      origin: "event",
    });
    const direct = buildPayables(demoSnapshot, TODAY, {
      ...NO_PAYABLE_FILTERS,
      origin: "direct",
    });
    expect(ev.rows.length + direct.rows.length).toBe(all.rows.length);
  });

  it("ordenação por saldo desc e vencimento com sem prazo por último", () => {
    expect(ids(sortPayables(all.rows, "balance"))).toEqual(["a1", "a2"]);
    expect(ids(sortPayables(all.rows, "due"))).toEqual(["a1", "a2"]);
  });

  it("agrupar mantém cada conta em um só grupo", () => {
    for (const by of ["creditor", "status", "origin"] as const) {
      const g = groupPayables(all.rows, by);
      expect(ids(g.flatMap((x) => x.rows)).sort()).toEqual(
        ids(all.rows).sort(),
      );
    }
  });
});
