import { afterEach, describe, expect, it, vi } from "vitest";
import { createGoogleSheetsDataSource } from "../google-sheets-data-source";
import { sheetSchemas } from "../sheets/schema";
import { cents, date, month } from "../sheets/convert";
import { syntheticResponse } from "./mock-sheets";
import { affectedSheets } from "../../domain/availability";

function setup() {
  const tables = sheetSchemas.map((schema) => ({
    values: [[...schema.headers]] as unknown[][],
  }));
  const table = (key: string) =>
    tables[sheetSchemas.findIndex((schema) => schema.key === key)];
  function row(key: string, cells: Record<number, unknown>) {
    const values: unknown[] = [];
    for (const [index, value] of Object.entries(cells))
      values[Number(index)] = value;
    table(key).values.push(values);
  }
  const fetchMock = vi.fn(
    async (url: string) =>
      new Response(JSON.stringify(syntheticResponse(url, tables)), {
        status: 200,
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const source = createGoogleSheetsDataSource({
    spreadsheetId: "synthetic-id",
    getAccessToken: async () => "synthetic-token",
  });
  return { tables, table, row, fetchMock, source };
}

afterEach(() => vi.unstubAllGlobals());
describe("Google Sheets adapter", () => {
  it("maps synthetic rows using exact headers and ignores rows without IDs", async () => {
    const m = setup();
    m.row("people", { 0: "p1", 1: "Pessoa fictícia" });
    m.row("debts", { 0: "d1", 2: "p1", 6: 45292, 7: 10.25, 10: 8.25 });
    m.row("receipts", {
      0: "r1",
      1: "d1",
      3: "p1",
      5: 2,
      11: 45292,
      12: "Competência da parcela",
    });
    m.row("debts", { 10: 123 });
    const snapshot = await m.source.getSnapshot();
    expect(snapshot.debts).toHaveLength(1);
    expect(snapshot.debts[0]).toMatchObject({
      originalCents: 1025,
      balanceCents: 825,
      originDate: "2024-01-01",
    });
    expect(snapshot.receipts[0]).toMatchObject({
      date: null,
      referenceMonth: "2024-01",
      amountCents: 200,
    });
    const [url, options] = m.fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    const query = new URL(url).searchParams;
    expect(query.getAll("ranges")).toHaveLength(14);
    expect(query.get("valueRenderOption")).toBe("UNFORMATTED_VALUE");
    expect(
      query
        .getAll("ranges")
        .find((range) => range.includes("Grupos de dívidas")),
    ).toContain("A1:AF2000");
    expect(options.cache).toBe("no-store");
  });
  it("rejects incompatible headers, duplicates and missing references", async () => {
    let m = setup();
    m.table("people").values[0][0] = "wrong";
    expect(
      affectedSheets((await m.source.getSnapshot()).availability),
    ).toContain("people");
    m = setup();
    m.row("people", { 0: "same" });
    m.row("people", { 0: "same" });
    expect(
      affectedSheets((await m.source.getSnapshot()).availability),
    ).toContain("people");
    m = setup();
    m.row("debts", { 0: "debt", 2: "absent" });
    expect(
      (await m.source.getSnapshot()).availability?.diagnostics,
    ).toContainEqual(
      expect.objectContaining({
        sheet: "Dívidas",
        field: "personId",
        category: "invalid_reference",
        severity: "error",
        action: "check_sheet",
      }),
    );
  });
  it("validates scopes and calculated split totals", async () => {
    const m = setup();
    m.row("people", { 0: "p" });
    m.row("events", { 0: "e", 11: "p" });
    m.row("expenses", { 0: "x", 1: "e", 5: "p", 9: 10 });
    m.row("splits", { 0: "s", 1: "x", 2: "p", 5: "e", 6: 9 });
    expect(affectedSheets((await m.source.getSnapshot()).availability)).toEqual(
      expect.arrayContaining(["splits", "expenses"]),
    );
  });
  it("validates cent precision and civil dates without timezone shifts", () => {
    expect(cents(12.34)).toBe(1234);
    expect(cents(-0.01)).toBe(-1);
    expect(() => cents(1.001)).toThrow();
    expect(date(45292)).toBe("2024-01-01");
    expect(() => date("2024-02-30")).toThrow();
    expect(month(45292)).toBe("2024-01");
    expect(date(null)).toBeNull();
  });
});

it("loads the 17-sheet synthetic template with grouped and event scenarios", async () => {
  const { readFileSync } = await import("node:fs");
  const template = JSON.parse(
    readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
  ) as { sheets: Record<string, unknown[][]> };
  expect(Object.keys(template.sheets)).toHaveLength(17);
  const ranges = sheetSchemas.map((schema) => ({
    values: template.sheets[schema.name],
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (url: string) =>
        new Response(JSON.stringify(syntheticResponse(url, ranges)), {
          status: 200,
        }),
    ),
  );
  const source = createGoogleSheetsDataSource({
    spreadsheetId: "synthetic-id",
    getAccessToken: async () => "synthetic-token",
  });
  const snapshot = await source.getSnapshot();
  expect(snapshot.debtGroups).toHaveLength(1);
  expect(snapshot.agreements[0].modality).toBe("Flexível");
  expect(snapshot.receipts[0].date).toBeNull();
  expect(snapshot.payables).toHaveLength(1);
  expect(
    snapshot.participants.filter((item) => item.eventId === "e2"),
  ).toHaveLength(11);
});

it("retries temporary errors and stops after three failures", async () => {
  vi.useFakeTimers();
  try {
    const fetchMock = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const source = createGoogleSheetsDataSource({
      spreadsheetId: "synthetic-id",
      getAccessToken: async () => "synthetic-token",
    });
    const pending = expect(source.getSnapshot()).rejects.toThrow("503");
    await vi.runAllTimersAsync();
    await pending;
    expect(fetchMock).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

it("does not retry an access denial", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", fetchMock);
  const source = createGoogleSheetsDataSource({
    spreadsheetId: "synthetic-id",
    getAccessToken: async () => "synthetic-token",
  });
  await expect(source.getSnapshot()).rejects.toThrow("403");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("preserves opaque optional history references", async () => {
  const m = setup();
  m.row("history", { 0: "h", 14: "unknown-target" });
  const snapshot = await m.source.getSnapshot();
  expect(snapshot.history[0].relatedId).toBe("unknown-target");
});

it("returns diagnostics without rejecting optional historical references", async () => {
  const m = setup();
  m.row("people", { 0: "PES-1" });
  m.row("debtGroups", { 0: "GRP-1", 1: "PES-1", 13: "ACD-1" });
  m.row("agreements", {
    0: "ACD-1",
    1: "GRP-1",
    3: "Sem acordo",
    4: "Ativo",
    13: "Grupo",
  });
  m.row("history", { 0: "EVT-1", 4: "Criação", 14: "ACD-1", 15: "GRP-1" });
  m.row("history", { 0: "EVT-2", 4: "Criação", 14: "EVE-404" });
  const snapshot = await m.source.getSnapshot();
  expect(snapshot.debtGroups[0].activeAgreementId).toBe("ACD-1");
  expect(snapshot.history).toHaveLength(2);
  expect(snapshot.diagnostics).toEqual([{ code: "history_reference_missing" }]);
});
