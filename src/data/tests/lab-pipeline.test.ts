import { describe, expect, it } from "vitest";
import {
  ExportError,
  inputColumnsOf,
  inputTsv,
  tablesFromBatchGet,
} from "../lab/lab-export";
import { runLocalLab } from "../lab/lab-pipeline";
import { reconcile } from "../lab/lab-reconcile";
import { generateLab, type LabScenario } from "../lab/lab-seeds";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { sheetSchemas } from "../sheets/schema";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

describe("laboratório de ponta a ponta local (#162/#163/#164)", () => {
  for (const scenario of [
    "empty",
    "basic",
    "complete",
    "limits",
    "volume",
  ] as LabScenario[])
    it(`${scenario}: gera, reseta duas vezes, importa, compara, lê e concilia`, async () => {
      const report = await runLocalLab({ scenario, seed: 3, volume: 120 });
      expect(report).toMatchObject({
        evidence: "synthetic-local",
        ok: true,
        reconciliation: [],
        reset: { idempotent: true, formulasDestroyed: 0 },
        structure: { errors: 0, independent: true, equivalent: true },
      });
      expect(report.target).toContain("MOCK");
      expect(report.notProven.join()).toMatch(/Google/);
    });
});

describe("pontes do procedimento N2 (arquivos, sem rede)", () => {
  const structure = buildSyntheticStructure();
  const lab = generateLab("complete", { seed: 1 });
  it("exporta só colunas de entrada em TSV; automáticas ficam de fora", () => {
    const tsv = inputTsv(structure, lab.tables);
    const columns = inputColumnsOf(structure);
    expect(Object.keys(tsv)).toHaveLength(14);
    expect(columns["Dívidas"]).not.toContain("Saldo aberto (auto)");
    const first = tsv["Dívidas"].split("\n")[0].split("\t");
    expect(first).toHaveLength(columns["Dívidas"].length);
    expect(first[0]).toBe("DIV-001");
  });
  const batch = (tables: Record<string, unknown[][]>) => ({
    valueRanges: Object.entries(tables).map(([name, values]) => ({
      range: `'${name}'!A1:Z5000`,
      values,
    })),
  });
  it("concilia uma exportação batchGet válida e acusa valores alterados no Google", () => {
    const tables = tablesFromBatchGet(batch(lab.tables));
    const snap = assembleSnapshot(
      sheetSchemas.map((s) => ({
        key: s.key,
        sheet: s.name,
        ok: true as const,
        rows: tables[s.name],
      })),
    );
    expect(reconcile(snap, lab.oracle)).toEqual([]);
    const tampered = structuredClone(lab.tables);
    const headers = tampered["Dívidas"][0] as string[];
    (tampered["Dívidas"][1] as number[])[
      headers.indexOf("Saldo aberto (auto)")
    ] += 0.01;
    const bad = tablesFromBatchGet(batch(tampered));
    const found = reconcile(
      assembleSnapshot(
        sheetSchemas.map((s) => ({
          key: s.key,
          sheet: s.name,
          ok: true as const,
          rows: bad[s.name],
        })),
      ),
      lab.oracle,
    );
    expect(found.join()).toMatch(/open/);
  });
  it("rejeita exportações malformadas, duplicadas, incompletas ou acima dos limites", () => {
    const code = (payload: unknown) => {
      try {
        tablesFromBatchGet(payload);
        return "ok";
      } catch (e) {
        return e instanceof ExportError ? e.code : String(e);
      }
    };
    expect(code({})).toBe("no_value_ranges");
    expect(code({ valueRanges: [{ range: "A1:B2", values: [] }] })).toBe(
      "bad_range",
    );
    expect(
      code({
        valueRanges: [
          { range: "'Pessoas'!A1", values: [[1]] },
          { range: "'Pessoas'!A1", values: [[1]] },
        ],
      }),
    ).toBe("duplicate_range");
    expect(
      code({ valueRanges: [{ range: "'Pessoas'!A1", values: [[1]] }] }),
    ).toBe("missing_sheet");
    expect(
      code({
        valueRanges: [
          {
            range: "'Pessoas'!A1",
            values: Array.from({ length: 10001 }, () => [1]),
          },
        ],
      }),
    ).toBe("limits");
  });
});
