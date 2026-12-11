import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { resolveHeaders, SchemaError } from "../sheets/header-contract";
import { mapRow } from "../sheets/mapping";
import { sheetSchemas } from "../sheets/schema";
import { fixtureDataSource } from "../fixture-data-source";

/**
 * Caracterização (#161): congela o comportamento observável do adaptador ANTES da
 * consolidação do contrato, usando apenas a API pública (resolveHeaders/mapRow/assembleSnapshot).
 * Gerar/atualizar o golden só com GEN_CONTRACT_GOLDEN=1 e revisão explícita do diff.
 */
const goldenPath = "src/data/tests/contract-characterization-golden.json";
const probes: [string, unknown][] = [
  ["text", "x"],
  ["int", 3],
  ["cents", 12.34],
  ["fraction", 12.345],
  ["serial", 45292],
  ["iso", "2024-01-31"],
  ["timestamp", "2024-01-31T10:30"],
  ["month", "2024-05"],
  ["negative", -1],
  ["empty", ""],
];
function outcome(run: () => unknown): unknown {
  try {
    return run() ?? null;
  } catch (error) {
    return error instanceof SchemaError
      ? `${error.diagnostic.category}:${error.diagnostic.field}`
      : "error";
  }
}
function observe() {
  const result: Record<string, unknown> = {};
  for (const schema of sheetSchemas) {
    const header = [...schema.headers];
    const removal = header.map((_, i) =>
      outcome(() => {
        resolveHeaders(
          schema,
          header.filter((_label, j) => j !== i),
        );
      }),
    );
    const mapping = header.map((_, column) =>
      Object.fromEntries(
        probes.map(([label, value]) => {
          const row: unknown[] = header.map(() => undefined);
          row[0] = "ID-1";
          if (column !== 0) row[column] = value;
          const record = outcome(() => mapRow(schema.key, row));
          if (record === null || typeof record !== "object")
            return [label, record];
          const { id, ...rest } = record as Record<string, unknown>;
          void id;
          return [
            label,
            Object.fromEntries(
              Object.entries(rest).filter(([, value]) => value !== null),
            ),
          ];
        }),
      ),
    );
    result[schema.key] = {
      name: schema.name,
      end: schema.end,
      headers: header,
      removal,
      mapping,
    };
  }
  return result;
}
function fixtureTables() {
  return (
    JSON.parse(
      readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
    ) as {
      sheets: Record<string, unknown[][]>;
    }
  ).sheets;
}
async function observeSnapshots() {
  const tables = fixtureTables();
  const assembled = assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
  return {
    assembled: JSON.parse(JSON.stringify(assembled)) as unknown,
    fixture: JSON.parse(
      JSON.stringify(await fixtureDataSource.getSnapshot()),
    ) as unknown,
  };
}

describe("caracterização do contrato Sheets (#161)", () => {
  it("mantém cabeçalhos, obrigatoriedade e mapeamento por coluna", async () => {
    const observed = {
      contract: observe(),
      snapshots: await observeSnapshots(),
    };
    if (process.env.GEN_CONTRACT_GOLDEN === "1") {
      writeFileSync(goldenPath, `${JSON.stringify(observed)}\n`);
    }
    expect(observed).toEqual(JSON.parse(readFileSync(goldenPath, "utf8")));
  });
  it("cobre as 14 abas operacionais", () => {
    expect(sheetSchemas).toHaveLength(14);
  });
});
