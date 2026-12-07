import { describe, expect, it } from "vitest";
import { suggestSettlements } from "../settlement";

describe("suggestSettlements", () => {
  it("matches balances deterministically in cents without changing input", () => {
    const input = [
      { id: "b", balanceCents: -250 },
      { id: "a", balanceCents: -100 },
      { id: "c", balanceCents: 350 },
    ];
    expect(suggestSettlements(input)).toEqual([
      { debtorId: "a", creditorId: "c", amountCents: 100 },
      { debtorId: "b", creditorId: "c", amountCents: 250 },
    ]);
    expect(input[0].balanceCents).toBe(-250);
  });
  it("rejects mismatches, duplicate ids and fractional cents", () => {
    expect(() => suggestSettlements([{ id: "a", balanceCents: 1 }])).toThrow();
    expect(() =>
      suggestSettlements([
        { id: "a", balanceCents: 0 },
        { id: "a", balanceCents: 0 },
      ]),
    ).toThrow();
    expect(() =>
      suggestSettlements([{ id: "a", balanceCents: 0.5 }]),
    ).toThrow();
    expect(suggestSettlements([])).toEqual([]);
  });
});
