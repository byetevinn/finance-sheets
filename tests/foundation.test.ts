import { describe, expect, it } from "vitest";
import { fixtureDataSource } from "../src/data/fixture-data-source";
import { isMoneyCents } from "../src/domain/money";

describe("foundation contracts", () => {
  it("returns a synthetic snapshot with all collections", async () => {
    const snapshot = await fixtureDataSource.getSnapshot();
    expect(Object.keys(snapshot).sort()).toEqual(
      [
        "people",
        "debts",
        "debtGroups",
        "agreements",
        "installments",
        "receipts",
        "payables",
        "payments",
        "events",
        "participants",
        "expenses",
        "splits",
        "settlements",
        "history",
        "diagnostics",
      ].sort(),
    );
    expect(
      Object.values(snapshot).every(
        (items) => Array.isArray(items) && items.length >= 0,
      ),
    ).toBe(true);
  });
  it("accepts only safe integer cents", () => {
    expect(isMoneyCents(100)).toBe(true);
    expect(isMoneyCents(-1)).toBe(true);
    expect(isMoneyCents(1.5)).toBe(false);
    expect(isMoneyCents(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
  });
});
