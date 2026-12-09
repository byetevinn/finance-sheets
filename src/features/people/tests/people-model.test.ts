import { describe, expect, it } from "vitest";
import { debt, payable, person } from "../../../shared/session/demo-builders";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildDashboard } from "../../dashboard/lib/dashboard-model";
import { buildPeople } from "../lib/people-model";
import { filterPeople, sortPeople } from "../lib/people-organize";

const TODAY = "2026-12-07";
const base = (over: Partial<SnapshotView> = {}): SnapshotView => ({
  ...structuredClone(demoSnapshot),
  ...over,
});
const row = (m: ReturnType<typeof buildPeople>, id: string) =>
  m.rows.find((r) => r.person.id === id)!;

describe("Central de pessoas: posição bilateral por ID", () => {
  it("reconcilia com o dashboard: soma por pessoa = totais; centavos inteiros", () => {
    const m = buildPeople(demoSnapshot, TODAY);
    const dash = buildDashboard(demoSnapshot);
    const sum = (f: (r: (typeof m.rows)[number]) => number | null) =>
      m.rows.reduce((a, r) => a + (f(r) ?? 0), 0);
    expect(sum((r) => r.receivable.cents)).toBe(dash.totals.receivableCents);
    expect(sum((r) => r.payable.cents)).toBe(dash.totals.payableCents);
    for (const d of dash.people) {
      const r = row(m, d.personId);
      expect(r.receivable.cents).toBe(d.receivableCents);
      expect(r.payable.cents).toBe(d.payableCents);
    }
    expect(m.unlinked).toEqual({ receivables: 0, payables: 0 });
  });

  it("não soma o grupo informativo: só dívidas individuais", () => {
    const ana = row(buildPeople(demoSnapshot, TODAY), "p-ana");
    expect(ana.receivable.cents).toBe(150_000 + 70_000);
    expect(ana.receivable.count).toBe(2);
  });

  it("credor e devedor simultâneos: dois lados e saldo líquido informativo sem compensar", () => {
    const s = base({
      debts: [debt({ id: "dx", personId: "p-davi", balanceCents: 10_000 })],
    });
    const davi = row(buildPeople(s, TODAY), "p-davi");
    expect(davi.receivable.cents).toBe(10_000);
    expect(davi.payable.cents).toBe(25_000);
    expect(davi.netCents).toBe(-15_000);
    expect(davi.direction).toBe("pay");
    // os modelos operacionais continuam com os saldos originais, sem baixa
    expect(davi.debts[0].debt.balanceCents).toBe(10_000);
    expect(davi.payables[0].payable.balanceCents).toBe(25_000);
  });

  it("saldo desconhecido não vira zero: lado indeterminado, líquido e direção nulos", () => {
    const s = base({
      debts: [
        debt({ id: "dx", personId: "p-bruno", balanceCents: 5_000 }),
        debt({ id: "dy", personId: "p-bruno", balanceCents: null }),
      ],
    });
    const bruno = row(buildPeople(s, TODAY), "p-bruno");
    expect(bruno.receivable).toMatchObject({ state: "unknown", cents: null });
    expect(bruno.netCents).toBeNull();
    expect(bruno.direction).toBeNull();
  });

  it("fonte degradada: lado indisponível explícito, o outro permanece e o líquido fica indeterminado", () => {
    const s = base({
      availability: { unavailable: ["payments"], diagnostics: [] },
    });
    const m = buildPeople(s, TODAY);
    expect(m.payablesAvailable).toBe(false);
    expect(m.receivablesAvailable).toBe(true);
    const ana = row(m, "p-ana");
    expect(ana.payable.state).toBe("unavailable");
    expect(ana.payable.cents).toBeNull();
    expect(ana.receivable.state).toBe("known");
    expect(ana.netCents).toBeNull();
    expect(ana.direction).toBeNull();
  });

  it("pessoa sem movimentos tem zero real e equilíbrio; nomes iguais com IDs distintos não se misturam", () => {
    const s = base({
      people: [
        ...demoSnapshot.people,
        person("p-x1", "Gêmeo"),
        person("p-x2", "gemeo"),
      ],
      debts: [
        ...demoSnapshot.debts,
        debt({ id: "dg", personId: "p-x2", balanceCents: 700 }),
      ],
    });
    const m = buildPeople(s, TODAY);
    const x1 = row(m, "p-x1");
    const x2 = row(m, "p-x2");
    expect(x1).toMatchObject({
      duplicateName: true,
      direction: "even",
      netCents: 0,
    });
    expect(x1.receivable).toEqual({ state: "known", cents: 0, count: 0 });
    expect(x2.receivable.cents).toBe(700);
    expect(row(m, "p-ana").duplicateName).toBe(false);
  });

  it("vínculos ausentes ficam fora das posições e são contados", () => {
    const s = base({
      debts: [
        ...demoSnapshot.debts,
        debt({ id: "dz", personId: "p-ausente", balanceCents: 999 }),
      ],
      payables: [
        ...demoSnapshot.payables,
        payable({
          id: "az",
          creditorId: null,
          description: "x",
          balanceCents: 1,
        }),
      ],
    });
    const m = buildPeople(s, TODAY);
    expect(m.unlinked).toEqual({ receivables: 1, payables: 1 });
    expect(m.rows.reduce((a, r) => a + (r.receivable.cents ?? 0), 0)).toBe(
      buildDashboard(demoSnapshot).totals.receivableCents,
    );
  });

  it("busca por nome/apelido sem acento nem ID; ordenação com desconhecidos por último", () => {
    const m = buildPeople(demoSnapshot, TODAY);
    expect(
      filterPeople(m.rows, "DAVI ficticio").map((r) => r.person.id),
    ).toEqual(["p-davi"]);
    expect(filterPeople(m.rows, "p-davi")).toHaveLength(0);
    expect(filterPeople(m.rows, "150000")).toHaveLength(0);
    const sorted = sortPeople(m.rows, "receivable").map((r) => r.person.id);
    expect(sorted.slice(0, 3)).toEqual(["p-ana", "p-carla", "p-bruno"]);
    const unknown = buildPeople(
      base({
        debts: [debt({ id: "dq", personId: "p-ana", balanceCents: null })],
      }),
      TODAY,
    );
    expect(sortPeople(unknown.rows, "receivable").at(-1)?.person.id).toBe(
      "p-ana",
    );
  });
});
