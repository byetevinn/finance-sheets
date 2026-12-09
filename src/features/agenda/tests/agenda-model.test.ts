import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import {
  buildAgenda,
  calendarCells,
  groupAgenda,
  itemsByDay,
  shiftMonth,
} from "../lib/agenda-model";

const TODAY = "2026-12-09";
const dec = buildAgenda(demoSnapshot, "2026-12", TODAY);

describe("agenda local", () => {
  it("dezembro: uma entrada por parcela/conta com data existente, em ordem cronológica", () => {
    expect(dec.items.map((x) => [x.date, x.kind])).toEqual([
      ["2026-12-10", "receivable"],
      ["2026-12-15", "payable"],
      ["2026-12-20", "receivable"],
    ]);
    expect(dec.items.every((x) => x.date)).toBe(true);
  });

  it("totais agendados separam receber e pagar e usam saldos em aberto (sem misturar realizados)", () => {
    expect(dec.totals.receivableCents).toBe(50_000 + 120_000 + 70_000); // + sem prazo
    expect(dec.totals.payableCents).toBe(60_000 + 25_000);
    expect(dec.totals.receivedCents).toBe(0);
    expect(dec.totals.paidCents).toBe(0);
  });

  it("sem prazo: bloco próprio, sem data inventada, independente do mês", () => {
    expect(dec.undated.map((x) => x.id).sort()).toEqual(["a:a2", "i:i6"]);
    expect(
      dec.undated.every((x) => x.date === null && x.status === "undated"),
    ).toBe(true);
    const jan = buildAgenda(demoSnapshot, "2027-01", TODAY);
    expect(jan.undated).toHaveLength(2);
  });

  it("realizado aparece na data efetiva e não entra no total a receber/pagar", () => {
    const nov = buildAgenda(demoSnapshot, "2026-11", TODAY);
    const kinds = nov.items.map((x) => x.kind);
    expect(kinds).toContain("receipt");
    expect(kinds).toContain("payment");
    expect(nov.totals.receivedCents).toBe(50_000);
    // parcela quitada (i2) listada como quitada, fora do saldo a receber
    const paid = nov.items.find((x) => x.id === "i:i2")!;
    expect(paid).toMatchObject({ status: "paid", settled: true });
    expect(nov.totals.receivableCents).not.toBeNull();
    expect(
      nov.items.filter((x) => x.kind === "receivable" && !x.settled),
    ).toHaveLength(0);
  });

  it("recebimento sem data não vira entrada datada (só conta na parcela)", () => {
    const ids = [...buildAgenda(demoSnapshot, "2026-09", TODAY).items].map(
      (x) => x.id,
    );
    expect(ids).not.toContain("r:r2");
    expect(ids).not.toContain("r:r3");
  });

  it("atraso só com data confirmada no passado", () => {
    const oct = buildAgenda(demoSnapshot, "2026-10", TODAY);
    expect(oct.items.find((x) => x.id === "i:i1")?.status).toBe("overdue");
    const approx = {
      ...demoSnapshot,
      installments: demoSnapshot.installments.map((i) =>
        i.id === "i1" ? { ...i, datePrecision: "approximate" } : i,
      ),
    };
    expect(
      buildAgenda(approx, "2026-10", TODAY).items.find((x) => x.id === "i:i1")
        ?.status,
    ).toBe("pending");
  });

  it("filtro por tipo e pessoa; evento só com data de início e nunca com valor", () => {
    const pay = buildAgenda(demoSnapshot, "2026-12", TODAY, {
      type: "pay",
      personId: "",
    });
    expect(
      pay.items.every((x) => x.kind === "payable" || x.kind === "payment"),
    ).toBe(true);
    const ana = buildAgenda(demoSnapshot, "2026-12", TODAY, {
      type: "",
      personId: "p-ana",
    });
    expect(
      ana.items.every((x) => x.personId === "p-ana" || x.kind === "event"),
    ).toBe(true);
    const jan = buildAgenda(demoSnapshot, "2027-01", TODAY, {
      type: "event",
      personId: "",
    });
    expect(jan.items.map((x) => [x.kind, x.amountCents, x.status])).toEqual([
      ["event", null, "provisional"],
    ]);
  });

  it("versão de plano inativa não vira entrada (sem dupla contagem)", () => {
    const withOld = {
      ...demoSnapshot,
      installments: [
        ...demoSnapshot.installments,
        {
          ...demoSnapshot.installments.find((i) => i.id === "i3")!,
          id: "i3-old",
          planState: "superseded",
        },
      ],
    };
    const items = buildAgenda(withOld, "2026-12", TODAY).items;
    expect(items.filter((x) => x.date === "2026-12-10")).toHaveLength(1);
  });

  it("agenda e calendário mostram exatamente as mesmas entradas datadas", () => {
    const byDay = itemsByDay(dec.items);
    const flat = [...byDay.values()]
      .flat()
      .map((x) => x.id)
      .sort();
    expect(flat).toEqual(dec.items.map((x) => x.id).sort());
    const grouped = groupAgenda(dec.items, "date")
      .flatMap((g) => g.items.map((x) => x.id))
      .sort();
    expect(grouped).toEqual(flat);
  });

  it("agrupamentos por pessoa e situação cobrem todas as entradas uma única vez", () => {
    for (const by of ["person", "status"] as const) {
      const ids = groupAgenda(dec.items, by).flatMap((g) =>
        g.items.map((x) => x.id),
      );
      expect(ids.sort()).toEqual(dec.items.map((x) => x.id).sort());
    }
  });

  it("saldo desconhecido torna o total desconhecido, nunca zero", () => {
    const unknown = {
      ...demoSnapshot,
      installments: demoSnapshot.installments.map((i) =>
        i.id === "i3" ? { ...i, balanceCents: null } : i,
      ),
    };
    expect(
      buildAgenda(unknown, "2026-12", TODAY).totals.receivableCents,
    ).toBeNull();
  });

  it("calendário: sete colunas, preenchimento e navegação de mês", () => {
    const cells = calendarCells("2026-12");
    expect(cells.length % 7).toBe(0);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells[1]).toBe(null); // 1º de dezembro de 2026 é terça-feira
    expect(cells[2]).toBe("2026-12-01");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
