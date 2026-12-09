import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import {
  NO_FILTERS,
  buildReceivables,
  hasActiveFilters,
} from "../lib/receivables-model";
import {
  groupReceivables,
  nextDue,
  sortReceivables,
} from "../lib/receivables-organize";

const all = buildReceivables(demoSnapshot);
const ids = (rows: { debt: { id: string } }[]) => rows.map((r) => r.debt.id);

describe("lista de recebíveis: busca, filtros avançados, ordenação e grupos", () => {
  it("sem filtros mantém o total do modelo existente", () => {
    expect(all.totals.balanceCents).toBe(410_000);
    expect(all.allCount).toBe(all.rows.length);
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
  });

  it("busca local ignora acento/caixa e usa descrição, pessoa e grupo", () => {
    const q = (query: string) =>
      ids(buildReceivables(demoSnapshot, { ...NO_FILTERS, query }).rows);
    expect(q("EMPRESTIMO").length).toBeGreaterThan(0);
    expect(q("bruno")).toEqual(["d3"]);
    expect(q("grupo ficticio ana").length).toBeGreaterThan(0);
    expect(q("inexistente-xyz")).toEqual([]);
  });

  it("recorte altera os totais mas allCount continua o do universo", () => {
    const cut = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      query: "bruno",
    });
    expect(cut.allCount).toBe(all.allCount);
    expect(cut.totals.balanceCents).toBe(70_000);
    expect(hasActiveFilters({ ...NO_FILTERS, query: "x" })).toBe(true);
  });

  it("faixa de saldo e grupo/origem são aplicados e saldo nulo fica de fora", () => {
    const range = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      min: "1.000,00",
    });
    expect(range.rows.every((r) => (r.debt.balanceCents ?? 0) >= 100_000)).toBe(
      true,
    );
    const withGroup = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      grouping: "with",
    });
    expect(withGroup.rows.every((r) => r.group)).toBe(true);
    const noGroup = buildReceivables(demoSnapshot, {
      ...NO_FILTERS,
      grouping: "none",
    });
    expect(withGroup.rows.length + noGroup.rows.length).toBe(all.rows.length);
    const unknown = {
      ...demoSnapshot,
      debts: demoSnapshot.debts.map((d) =>
        d.id === "d3" ? { ...d, balanceCents: null } : d,
      ),
    };
    expect(
      ids(buildReceivables(unknown, { ...NO_FILTERS, min: "0" }).rows),
    ).not.toContain("d3");
  });

  it("ordenação: saldo desc, vencimento (sem data por último), nome, recência", () => {
    const bal = sortReceivables(all.rows, "balance").map(
      (r) => r.debt.balanceCents,
    );
    expect([...bal].sort((a, b) => (b ?? -1) - (a ?? -1))).toEqual(bal);
    const due = sortReceivables(all.rows, "due");
    const dates = due.map(nextDue);
    const firstNull = dates.indexOf(null);
    if (firstNull >= 0)
      expect(dates.slice(firstNull).every((d) => d === null)).toBe(true);
    expect(sortReceivables(all.rows, "name")).toHaveLength(all.rows.length);
    expect(ids(sortReceivables(all.rows, "recent")).sort()).toEqual(
      ids(all.rows).sort(),
    );
  });

  it("agrupar nunca duplica nem perde dívidas; soma dos grupos = soma das linhas", () => {
    for (const by of ["person", "group", "status"] as const) {
      const groups = groupReceivables(all.rows, by);
      expect(ids(groups.flatMap((g) => g.rows)).sort()).toEqual(
        ids(all.rows).sort(),
      );
      const sum = groups
        .flatMap((g) => g.rows)
        .reduce((t, r) => t + (r.debt.balanceCents ?? 0), 0);
      expect(sum).toBe(all.totals.balanceCents);
    }
    expect(groupReceivables(all.rows, "")).toHaveLength(1);
  });
});
