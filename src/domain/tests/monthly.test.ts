import { expect, it } from "vitest";
import { fixtureDataSource } from "../../data/fixture-data-source";
import type { Installment, Receipt } from "../financial-snapshot";
import { monthlyTotals } from "../monthly";

it("prioritizes payment date, falls back to installment due date and excludes unknown months", async () => {
  const s = await fixtureDataSource.getSnapshot();
  s.installments = [];
  s.receipts = [];
  s.installments.push({
    id: "i",
    dueDate: "2024-01-10",
    historicalExpectedCents: 100,
    balanceCents: 25,
  } as Installment);
  s.receipts.push({
    id: "r1",
    installmentId: "i",
    date: "2024-02-01",
    amountCents: 50,
  } as Receipt);
  s.receipts.push({
    id: "r2",
    installmentId: "i",
    date: null,
    amountCents: 25,
  } as Receipt);
  s.receipts.push({
    id: "r3",
    installmentId: null,
    date: null,
    amountCents: 999,
  } as Receipt);
  expect(monthlyTotals(s)).toEqual([
    { month: "2024-01", forecastCents: 100, openCents: 25, receivedCents: 25 },
    { month: "2024-02", forecastCents: 0, openCents: 0, receivedCents: 50 },
  ]);
});

it("preserves missing values and negative reversals in the monthly series", async () => {
  const s = await fixtureDataSource.getSnapshot();
  s.installments = [];
  s.receipts = [
    {
      id: "a",
      date: "2024-03-01",
      amountCents: 123,
      installmentId: null,
    } as Receipt,
    {
      id: "b",
      date: "2024-03-02",
      amountCents: -23,
      installmentId: null,
    } as Receipt,
  ];
  expect(monthlyTotals(s)[0].receivedCents).toBe(100);
  s.receipts.push({
    id: "c",
    date: "2024-03-03",
    amountCents: null,
    installmentId: null,
  } as Receipt);
  expect(monthlyTotals(s)[0].receivedCents).toBeNull();
});
