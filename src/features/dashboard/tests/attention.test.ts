import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import {
  buildPayables,
  NO_PAYABLE_FILTERS,
} from "../../payables/lib/payables-model";
import {
  buildReceivables,
  NO_FILTERS,
  type DebtBucket,
} from "../../receivables/lib/receivables-model";
import { addDays, buildAttention, upcomingItems } from "../lib/attention";

const TODAY = "2026-12-09";
const att = buildAttention(demoSnapshot, TODAY);
const by = (k: string) => att.find((a) => a.kind === k);

describe("central de atenção", () => {
  it("cada linha é uma população própria com contagem e valor informativo", () => {
    expect(by("overdueReceivables")).toMatchObject({ count: 1, cents: 50_000 });
    expect(by("undatedReceivables")).toMatchObject({ count: 2 });
    expect(by("undatedPayables")).toMatchObject({ count: 1, cents: 25_000 });
    expect(by("upcoming")).toMatchObject({ count: 2 }); // parcela de 10/12 e conta de 15/12; a de 20/12 fica fora
    expect(by("upcoming")?.cents).toBeUndefined();
    expect(by("overduePayables")).toBeUndefined(); // contagem zero é omitida
  });

  it("drill-down reproduz exatamente a população (contagem = linhas da lista filtrada)", () => {
    for (const a of att) {
      if (a.target.section === "receivables") {
        const rows = buildReceivables(demoSnapshot, {
          ...NO_FILTERS,
          bucket: a.target.bucket as DebtBucket,
          personId: a.target.personId ?? "",
        }).rows;
        expect(rows).toHaveLength(a.count);
      }
      if (a.target.section === "payables") {
        const rows = buildPayables(demoSnapshot, TODAY, {
          ...NO_PAYABLE_FILTERS,
          bucket: a.target.bucket as "late" | "undated",
          creditorId: a.target.creditorId ?? "",
        }).rows;
        expect(rows).toHaveLength(a.count);
      }
    }
  });

  it("filtro por pessoa restringe todas as linhas", () => {
    const ana = buildAttention(demoSnapshot, TODAY, "p-ana");
    expect(ana.find((a) => a.kind === "undatedPayables")).toBeUndefined();
    expect(ana.find((a) => a.kind === "overdueReceivables")?.count).toBe(1);
    expect(
      ana.find((a) => a.kind === "overdueReceivables")?.target.personId,
    ).toBe("p-ana");
  });

  it("data aproximada passada não vira atraso confirmado", () => {
    const approx = {
      ...demoSnapshot,
      payables: demoSnapshot.payables.map((p) =>
        p.id === "a1"
          ? { ...p, dueDate: "2026-12-01", datePrecision: "approximate" }
          : p,
      ),
    };
    expect(
      buildAttention(approx, TODAY).find((a) => a.kind === "overduePayables"),
    ).toBeUndefined();
    const confirmed = {
      ...demoSnapshot,
      payables: demoSnapshot.payables.map((p) =>
        p.id === "a1"
          ? { ...p, dueDate: "2026-12-01", datePrecision: "confirmed" }
          : p,
      ),
    };
    expect(
      buildAttention(confirmed, TODAY).find((a) => a.kind === "overduePayables")
        ?.count,
    ).toBe(1);
  });

  it("próximos vencimentos: sem quitados, sem atrasados, janela atravessa o mês e sem duplicar", () => {
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05");
    const items = upcomingItems(demoSnapshot, TODAY, 30);
    expect(items.map((i) => i.id).sort()).toEqual(["a:a1", "i:i3", "i:i7"]);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(items.every((i) => !i.settled && (i.date ?? "") >= TODAY)).toBe(
      true,
    );
  });

  it("acertos pendentes de evento", () => {
    const withSettlement = {
      ...demoSnapshot,
      events: demoSnapshot.events.map((e, i) =>
        i === 0 ? { ...e, status: "awaiting-settlement" } : e,
      ),
    };
    expect(
      buildAttention(withSettlement, TODAY).find(
        (a) => a.kind === "pendingSettlements",
      )?.count,
    ).toBe(1);
  });
});
