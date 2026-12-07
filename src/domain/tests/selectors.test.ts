import { expect, it } from "vitest";
import { fixtureDataSource } from "../../data/fixture-data-source";
import { openTotals } from "../selectors";

it("uses individual debts, excludes groups and preserves missing balances", async () => {
  const snapshot = await fixtureDataSource.getSnapshot();
  snapshot.debts = [];
  snapshot.payables = [];
  expect(openTotals(snapshot)).toEqual({
    receivableCents: 0,
    payableCents: 0,
    netCents: 0,
  });
  snapshot.debts.push({
    id: "synthetic",
    personId: null,
    description: null,
    category: null,
    originDate: null,
    originalCents: null,
    adjustmentCents: null,
    receivedCents: null,
    balanceCents: null,
    scheduledCents: null,
    undatedCents: null,
    overdueCents: null,
    status: null,
    groupId: null,
    eventSettlementId: null,
  });
  expect(openTotals(snapshot)).toEqual({
    receivableCents: null,
    payableCents: 0,
    netCents: null,
  });
  snapshot.debts[0].balanceCents = 123;
  expect(openTotals(snapshot).receivableCents).toBe(123);
});
