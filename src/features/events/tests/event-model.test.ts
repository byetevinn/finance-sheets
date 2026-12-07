import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { allocate } from "../../../shared/session/demo-events";
import { buildEventDetail, eventsOf } from "../lib/event-model";
import { suggestSettlements } from "../../../domain/settlement";

describe("evento com 12 participantes (fixture fictícia)", () => {
  const d = buildEventDetail(demoSnapshot, "ev1")!;

  it("tem 12 participantes e o casal pesa 2", () => {
    expect(d.participants).toHaveLength(12);
    expect(
      d.participants.find((r) => r.participant.personId === "p-bruno")!
        .participant.weight,
    ).toBe(2);
  });

  it("soma dos saldos é zero e todo saldo concilia com a fórmula", () => {
    expect(d.balanceSumCents).toBe(0);
    expect(d.reconciles).toBe(true);
    expect(d.participants.every((r) => !r.diverges)).toBe(true);
  });

  it("custo soma despesas e estorno negativo reduz a categoria", () => {
    expect(d.costCents).toBe(100_000 + 90_000 + 60_000 - 10_000 + 36_000);
    expect(d.event.totalCents).toBe(d.costCents);
    expect(d.categories.find((c) => c.category === "tours")!.totalCents).toBe(
      80_000,
    );
  });

  it("rateio fecha exatamente em centavos por despesa", () => {
    expect(d.expenses.every((e) => !e.splitMismatch)).toBe(true);
    expect(
      d.expenses.every((e) => e.splitTotalCents === e.expense.amountCents),
    ).toBe(true);
  });

  it("múltiplos pagadores somam o custo", () => {
    expect(d.payers.length).toBeGreaterThan(3);
    expect(d.payers.reduce((a, p) => a + (p.advancedCents ?? 0), 0)).toBe(
      d.costCents,
    );
  });

  it("sugestões são provisórias e zeram todos os saldos", () => {
    const rest = new Map(
      d.participants.map((r) => [
        r.participant.personId,
        r.participant.balanceCents,
      ]),
    );
    for (const s of d.suggestions) {
      rest.set(s.debtorId, (rest.get(s.debtorId) ?? 0) + s.amountCents);
      rest.set(s.creditorId, (rest.get(s.creditorId) ?? 0) - s.amountCents);
    }
    expect([...rest.values()].every((v) => v === 0)).toBe(true);
    expect(
      d.suggestions.every(
        (s) => Number.isInteger(s.amountCents) && s.amountCents > 0,
      ),
    ).toBe(true);
    expect(
      demoSnapshot.settlements.every((x) => x.status !== "suggested"),
    ).toBe(true);
  });

  it("transferência parcial aparece como acerto formalizado, sem duplicar na sugestão", () => {
    expect(d.formalized.map((x) => x.id)).toEqual(["s1"]);
    const f1 = d.participants.find(
      (r) => r.participant.personId === "p-f1",
    )!.participant;
    expect(f1.transferredCents).toBe(5_000);
  });

  it("filtro 'meus' mostra só o dono", () => {
    const mine = buildEventDetail(demoSnapshot, "ev1", "mine")!;
    expect(mine.participants.map((r) => r.participant.personId)).toEqual([
      "p-ana",
    ]);
    expect(
      mine.suggestions.every(
        (s) => s.debtorId === "p-ana" || s.creditorId === "p-ana",
      ),
    ).toBe(true);
  });

  it("evento encerrado não gera sugestões; evento inexistente é nulo", () => {
    expect(buildEventDetail(demoSnapshot, "ev2")!.suggestions).toEqual([]);
    expect(buildEventDetail(demoSnapshot, "nope")).toBeNull();
    expect(eventsOf(demoSnapshot)[0].id).toBe("ev1");
  });

  it("divergência de saldo e rateio é exibida sem correção", () => {
    const x = structuredClone(demoSnapshot);
    x.participants[0].balanceCents = (x.participants[0].balanceCents ?? 0) + 1;
    const bad = buildEventDetail(x, "ev1")!;
    expect(bad.reconciles).toBe(false);
    expect(bad.suggestions).toEqual([]);
    expect(bad.participants[0].diverges).toBe(true);
  });
});

describe("casos pequenos independentes", () => {
  it("casal e divisão desigual: 10.000 com pesos 2:1 soma exatamente", () => {
    expect(allocate(10_000, [2, 1])).toEqual([6_667, 3_333]);
    expect(allocate(-10_000, [2, 1])).toEqual([-6_667, -3_333]);
  });

  it("três pessoas com 1 centavo restante", () => {
    const parts = allocate(100, [1, 1, 1]);
    expect(parts).toEqual([34, 33, 33]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("sugestão determinística e erro se saldos não fecham", () => {
    expect(
      suggestSettlements([
        { id: "b", balanceCents: -300 },
        { id: "a", balanceCents: -100 },
        { id: "c", balanceCents: 400 },
      ]),
    ).toEqual([
      { debtorId: "a", creditorId: "c", amountCents: 100 },
      { debtorId: "b", creditorId: "c", amountCents: 300 },
    ]);
    expect(() => suggestSettlements([{ id: "a", balanceCents: 1 }])).toThrow();
  });
});
