import { afterEach, describe, expect, it, vi } from "vitest";
import { READ_LIMITS, readSheetValues } from "../sheets/read-sheet-values";
import { sheetSchemas } from "../sheets/schema";
import { moduleAvailable } from "../../domain/availability";
import { createGoogleSheetsDataSource } from "../google-sheets-data-source";
import { syntheticResponse } from "./mock-sheets";

const options = {
  spreadsheetId: "synthetic-id",
  getAccessToken: async () => "synthetic-token",
};
function tables() {
  return sheetSchemas.map((schema) => ({
    values: [[...schema.headers]] as unknown[][],
  }));
}
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("bounded Sheets transport", () => {
  it("reads beyond row 1500 including gaps, formulas and shifted columns with three sequential requests", async () => {
    const fixture = tables();
    const people = fixture.find((_, i) => sheetSchemas[i].key === "people")!;
    people.values[0].unshift("extra");
    people.values[1600] = ["", "synthetic-id", "Pessoa fictícia"];
    for (let index = 1; index < 1600; index++) people.values[index] = [];
    people.values[1501] = ["", "", "#REF!"];
    const mock = vi.fn(async (url: string, init: RequestInit) => {
      expect(init.cache).toBe("no-store");
      return response(syntheticResponse(url, fixture));
    });
    vi.stubGlobal("fetch", mock);
    const result = await readSheetValues(options);
    expect(result.map((item) => item.key)).toEqual(
      sheetSchemas.map((s) => s.key),
    );
    const entry = result.find((item) => item.key === "people");
    expect(entry?.ok && entry.rows[1600][1]).toBe("synthetic-id");
    expect(entry?.ok && entry.rows[1501][2]).toBe("#REF!");
    expect(mock).toHaveBeenCalledTimes(3);
    const query = new URL(mock.mock.calls[1][0]).searchParams;
    expect(query.getAll("ranges")).toHaveLength(14);
    expect(query.get("valueRenderOption")).toBe("UNFORMATTED_VALUE");
  });
  it("returns a complete snapshot with a financial record beyond row 1500", async () => {
    const fixture = tables();
    const people =
      fixture[sheetSchemas.findIndex((sheet) => sheet.key === "people")].values;
    const debts =
      fixture[sheetSchemas.findIndex((sheet) => sheet.key === "debts")].values;
    people.push(["person-synthetic", "Pessoa fictícia"]);
    while (debts.length < 1601) debts.push([]);
    debts.push([
      "debt-synthetic",
      "",
      "person-synthetic",
      "",
      "",
      "",
      "",
      12.34,
      "",
      "",
      12.34,
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => response(syntheticResponse(url, fixture))),
    );
    const snapshot = await createGoogleSheetsDataSource(options).getSnapshot();
    expect(snapshot.debts).toHaveLength(1);
    expect(snapshot.debts[0].balanceCents).toBe(1234);
  });
  it.each([
    ["rowCount", READ_LIMITS.rows + 1],
    ["columnCount", READ_LIMITS.columns + 1],
  ] as const)(
    "rejects oversized allocated %s without reading a partial grid",
    async (field, value) => {
      const fixture = tables();
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          const data = syntheticResponse(url, fixture);
          if (data.sheets)
            data.sheets[0].properties.gridProperties[field] = value;
          return response(data);
        }),
      );
      const result = await readSheetValues(options);
      expect(result[0]).toMatchObject({
        ok: false,
        diagnostic: { category: "grid_limit_exceeded" },
      });
    },
  );
  it("accepts the exact row and column limits when the aggregate is within budget", async () => {
    const fixture = tables();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.sheets) {
          data.sheets[0].properties.gridProperties.rowCount = READ_LIMITS.rows;
          data.sheets[0].properties.gridProperties.columnCount = 60;
          data.sheets[1].properties.gridProperties.columnCount =
            READ_LIMITS.columns;
        }
        return response(data);
      }),
    );
    expect((await readSheetValues(options)).every((item) => item.ok)).toBe(
      true,
    );
  });
  it("marks an oversized grid unavailable and blocks dependent totals", async () => {
    const fixture = tables();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.sheets)
          data.sheets[0].properties.gridProperties.rowCount =
            READ_LIMITS.rows + 1;
        return response(data);
      }),
    );
    const snapshot = await createGoogleSheetsDataSource(options).getSnapshot();
    expect(snapshot.availability?.diagnostics).toContainEqual({
      sheet: "Dívidas",
      field: null,
      category: "grid_limit_exceeded",
      severity: "error",
      action: "check_sheet",
      scope: "sheet",
      key: "debts",
    });
    expect(moduleAvailable(snapshot, "dashboard")).toBe(false);
    expect(moduleAvailable(snapshot, "receivables")).toBe(false);
  });
  it("rejects total allocated cells and makes no values request", async () => {
    const fixture = tables();
    const mock = vi.fn(async (url: string) => {
      const data = syntheticResponse(url, fixture);
      if (data.sheets)
        for (const sheet of data.sheets) {
          sheet.properties.gridProperties.rowCount = 10000;
          sheet.properties.gridProperties.columnCount = 32;
        }
      return response(data);
    });
    vi.stubGlobal("fetch", mock);
    expect(
      (await readSheetValues(options)).every(
        (item) =>
          !item.ok && item.diagnostic.category === "cell_limit_exceeded",
      ),
    ).toBe(true);
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("rejects swapped ranges and payload identity rather than assigning rows to a different table", async () => {
    const fixture = tables();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.valueRanges)
          [data.valueRanges[0], data.valueRanges[1]] = [
            data.valueRanges[1],
            data.valueRanges[0],
          ];
        return response(data);
      }),
    );
    const result = await readSheetValues(options);
    expect(result[0]).toMatchObject({
      ok: false,
      diagnostic: { category: "invalid_range" },
    });
    expect(result[1]).toMatchObject({
      ok: false,
      diagnostic: { category: "invalid_range" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.valueRanges) data.spreadsheetId = "other";
        return response(data);
      }),
    );
    await expect(readSheetValues(options)).rejects.toThrow(
      "Incompatible Sheets response",
    );
  });
  it("fails if metadata changes between the two reads", async () => {
    const fixture = tables();
    let metadataCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.sheets && ++metadataCalls === 2)
          data.sheets[0].properties.gridProperties.rowCount++;
        return response(data);
      }),
    );
    await expect(readSheetValues(options)).rejects.toThrow("grid changed");
  });
  it("diagnoses missing, duplicated, invalid and non-grid sheet metadata", async () => {
    const fixture = tables();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.sheets) {
          data.sheets.splice(0, 1);
          data.sheets.push(data.sheets[0]);
          data.sheets[1].properties.gridProperties.rowCount = 0;
          data.sheets[2].properties.sheetType = "OBJECT";
        }
        return response(data);
      }),
    );
    const result = await readSheetValues(options);
    expect(result[0]).toMatchObject({
      ok: false,
      diagnostic: { category: "missing_or_duplicate_sheet" },
    });
    expect(result[1]).toMatchObject({
      ok: false,
      diagnostic: { category: "missing_or_duplicate_sheet" },
    });
    expect(result[2]).toMatchObject({
      ok: false,
      diagnostic: { category: "invalid_grid" },
    });
    expect(result[3]).toMatchObject({
      ok: false,
      diagnostic: { category: "invalid_grid" },
    });
  });
  it("rejects malformed rows and excessively large responses", async () => {
    const fixture = tables();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = syntheticResponse(url, fixture);
        if (data.valueRanges) data.valueRanges[0].values = [[{}]];
        return response(data);
      }),
    );
    expect((await readSheetValues(options))[0]).toMatchObject({
      ok: false,
      diagnostic: { category: "invalid_values" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            headers: { "content-length": String(READ_LIMITS.bytes + 1) },
          }),
      ),
    );
    await expect(readSheetValues(options)).rejects.toThrow("byte limit");
  });
  it("enforces the byte limit on a streamed body without a length header", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(" ".repeat(READ_LIMITS.bytes + 1))),
    );
    await expect(readSheetValues(options)).rejects.toThrow("byte limit");
  });
  it.each([401, 403])(
    "preserves status %i without retry or localized masking",
    async (status) => {
      const mock = vi.fn(async () => response({}, status));
      vi.stubGlobal("fetch", mock);
      await expect(readSheetValues(options)).rejects.toMatchObject({ status });
      expect(mock).toHaveBeenCalledTimes(1);
    },
  );
  it("retries a temporary response at most three times and preserves final status", async () => {
    vi.useFakeTimers();
    const mock = vi.fn(async () => response({}, 503));
    vi.stubGlobal("fetch", mock);
    const pending = expect(readSheetValues(options)).rejects.toMatchObject({
      status: 503,
    });
    await vi.runAllTimersAsync();
    await pending;
    expect(mock).toHaveBeenCalledTimes(3);
  });
  it("throws a sanitized global network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("private detail");
      }),
    );
    await expect(readSheetValues(options)).rejects.toThrow(
      "Sheets network request failed",
    );
  });
});
