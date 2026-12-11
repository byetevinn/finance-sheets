import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createGoogleSheetsDataSource } from "../google-sheets-data-source";
import { resolveHeaders, SchemaError } from "../sheets/header-contract";
import { sheetSchemas } from "../sheets/schema";
import { syntheticResponse } from "./mock-sheets";

type Tables = Record<string, unknown[][]>;
function fixture(): Tables {
  return (
    JSON.parse(
      readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
    ) as { sheets: Tables }
  ).sheets;
}
function schema(key: string) {
  const found = sheetSchemas.find((item) => item.key === key);
  if (!found) throw new Error("Unknown test schema");
  return found;
}
async function snapshot(tables: Tables) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(
            syntheticResponse(
              url,
              sheetSchemas.map((s) => ({ values: tables[s.name] })),
            ),
          ),
          { status: 200 },
        ),
    ),
  );
  return createGoogleSheetsDataSource({
    spreadsheetId: "synthetic-id",
    getAccessToken: async () => "synthetic-token",
  }).getSnapshot();
}
function move(table: unknown[][], from: number, to: number) {
  for (const row of table) {
    while (row.length <= from) row.push(undefined);
    const [cell] = row.splice(from, 1);
    row.splice(to, 0, cell);
  }
}
function insert(table: unknown[][], index: number, header: string) {
  table.forEach((row, i) => row.splice(index, 0, i === 0 ? header : "ignored"));
}
afterEach(() => vi.unstubAllGlobals());

describe("logical Sheets headers", () => {
  it("preserves the complete v1 snapshot with reordered and inserted columns across tables", async () => {
    const tables = fixture();
    const expected = await snapshot(tables);
    for (const { name } of sheetSchemas.filter(
      (sheet) => sheet.key !== "debtGroups",
    )) {
      move(tables[name], 0, 5);
      insert(tables[name], 2, "Extensão fictícia");
    }
    // Move primary fields while keeping the documented auxiliary sequence intact.
    move(tables["Grupos de dívidas"], 1, 8);
    insert(tables["Grupos de dívidas"], 3, "Extensão fictícia");
    tables["Aba independente"] = [["não utilizada"]];
    expect(await snapshot(tables)).toEqual(expected);
  });
  it("uses a registered alias and leaves optional fields null when absent", async () => {
    const tables = fixture();
    const receipts = tables["Recebimentos"];
    receipts[0][2] = "ID parcela";
    const people = tables["Pessoas"];
    people.forEach((row) => row.splice(2, 1));
    const result = await snapshot(tables);
    expect(result.people.every((person) => person.nickname === null)).toBe(
      true,
    );
    expect(result.receipts[0].installmentId).toBe(
      (await snapshot(fixture())).receipts[0].installmentId,
    );
  });
  it("rejects duplicate canonical and alias names, missing essentials and unknown versions with sanitized diagnostics", () => {
    const receipts = schema("receipts");
    const headers = [...receipts.headers];
    expect(() =>
      resolveHeaders(receipts, [...headers, "ID parcela"]),
    ).toThrowError(SchemaError);
    try {
      resolveHeaders(receipts, [...headers, "ID parcela"]);
    } catch (error) {
      expect((error as SchemaError).diagnostic).toEqual({
        sheet: "Recebimentos",
        field: "installmentId",
        category: "duplicate_field",
      });
    }
    expect(() =>
      resolveHeaders(
        receipts,
        headers.filter((item) => item !== "Valor recebido"),
      ),
    ).toThrow("amountCents");
    expect(() =>
      resolveHeaders(receipts, [...headers, "Finance Sheets schema v2"]),
    ).toThrow("unsupported_version");
    expect(
      resolveHeaders(receipts, [...headers, "Finance Sheets schema v1"])
        .version,
    ).toBe(1);
    expect(resolveHeaders(receipts, headers).version).toBe(1);
  });
  it("rejects ambiguous group auxiliary blocks and duplicate primary fields", () => {
    const groups = fixture()["Grupos de dívidas"][0];
    expect(() =>
      resolveHeaders(schema("debtGroups"), [...groups, ...groups.slice(16)]),
    ).toThrow("ambiguous_table");
    expect(() =>
      resolveHeaders(schema("debtGroups"), [...groups, "ID pessoa"]),
    ).toThrow("duplicate_field");
    const incomplete = [...groups];
    incomplete[23] = "outro";
    expect(() => resolveHeaders(schema("debtGroups"), incomplete)).toThrow(
      "ambiguous_table",
    );
    const withoutPrimary = [...groups];
    withoutPrimary[1] = "outro";
    expect(() => resolveHeaders(schema("debtGroups"), withoutPrimary)).toThrow(
      "missing_field",
    );
  });
  it("rejects every remaining exclusive auxiliary marker after multiple removals", () => {
    const primary = [...schema("debtGroups").headers];
    const markers = [
      "Pessoa",
      "Grupo / dívida",
      "Saldo",
      "Situação",
      "Atenção (valor)",
      "Composição",
      "ID unidade",
    ];
    for (const marker of markers) {
      expect(() =>
        resolveHeaders(schema("debtGroups"), [...primary, marker]),
      ).toThrow("ambiguous_table");
      expect(() =>
        resolveHeaders(schema("debtGroups"), [...primary, marker, marker]),
      ).toThrow("ambiguous_table");
    }
    expect(() =>
      resolveHeaders(schema("debtGroups"), [...primary, "ID pessoa", "Pessoa"]),
    ).toThrow("ambiguous_table");
    expect(
      resolveHeaders(schema("debtGroups"), [...primary, "Extensão fictícia"])
        .indexes[1],
    ).toBe(1);
    // Without any auxiliary-specific marker, a single shared ID cannot reveal its origin.
    const indistinguishable = [...primary];
    expect(
      resolveHeaders(schema("debtGroups"), indistinguishable).indexes[1],
    ).toBe(1);
  });
  it("requires dates and category used by financial calculations", () => {
    for (const [key, label] of [
      ["expenses", "Categoria"],
      ["receipts", "Data recebimento"],
      ["payments", "Data pagamento"],
      ["installments", "Vencimento"],
    ] as const) {
      const table = schema(key);
      expect(() =>
        resolveHeaders(
          table,
          table.headers.filter((item) => item !== label),
        ),
      ).toThrow("missing_field");
    }
  });
  it("ignores unknown extensions but rejects a future schema before returning data", async () => {
    const tables = fixture();
    const expected = await snapshot(tables);
    insert(tables["Dívidas"], 0, "extensão futura");
    tables["Dívidas"][1][0] = "#REF!";
    expect(await snapshot(tables)).toEqual(expected);
    tables["Pessoas"][0].push("Finance Sheets schema v2");
    await expect(snapshot(tables)).rejects.toMatchObject({
      diagnostic: {
        sheet: "Pessoas",
        field: null,
        category: "unsupported_version",
      },
    });
  });
  it("normalizes Unicode and edge whitespace but rejects equivalent duplicates", () => {
    const people = schema("people");
    const headers: string[] = [...people.headers];
    headers[0] = `  ${headers[0].normalize("NFD")}  `;
    expect(resolveHeaders(people, headers).indexes[0]).toBe(0);
    expect(() => resolveHeaders(people, [...headers, "ID pessoa"])).toThrow(
      "duplicate_field",
    );
    expect(() => resolveHeaders(people, [])).toThrow("missing_header");
  });
  it("validates the reordered group reference and isolates only the invalid receipt with its physical location", async () => {
    const tables = fixture();
    const receipts = tables["Recebimentos"];
    move(receipts, 9, 0);
    receipts[1][0] = "GRP-inexistente";
    // Localização física após reordenar: a coluna real (1) e a linha (2), sem valores.
    expect((await snapshot(tables)).availability).toMatchObject({
      unavailable: [],
      incomplete: ["receipts"],
      diagnostics: [
        {
          sheet: "Recebimentos",
          field: "groupId",
          category: "invalid_reference",
          severity: "error",
          action: "check_sheet",
          scope: "relation",
          locations: [{ row: 2, column: 1 }],
        },
      ],
    });
  });
  it("ignores rows without a primary ID even when the ID column is moved", async () => {
    const tables = fixture();
    const people = tables["Pessoas"];
    const before = (await snapshot(tables)).people.length;
    move(people, 0, 3);
    people.push(["", "", "", "", "ignored"]);
    expect((await snapshot(tables)).people).toHaveLength(before);
  });
});
