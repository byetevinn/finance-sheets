import { describe, expect, it } from "vitest";
import {
  ExportError,
  inputColumnsOf,
  inputBlocks,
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
  it("exporta blocos contíguos só de colunas de entrada, com a célula de colagem", () => {
    const blocks = inputBlocks(structure, lab.tables);
    const debts = blocks.filter((b) => b.sheet === "Dívidas");
    expect(debts.map((b) => b.paste)).toEqual(["A2", "E2", "Q2"]);
    expect(
      blocks.flatMap((b) => b.headers).some((h) => /\(auto\)/i.test(h)),
    ).toBe(false);
    expect(debts[0].headers).toEqual([
      "ID dívida",
      "ID despesa compartilhada",
      "ID pessoa",
    ]);
    expect(debts[0].tsv.split("\n")[0].split("\t")[0]).toBe("DIV-001");
    expect(new Set(blocks.map((b) => b.sheet)).size).toBe(14);
    expect(inputColumnsOf(structure)["Dívidas"]).not.toContain(
      "Saldo aberto (auto)",
    );
  });
  it("recusa células que virariam fórmula ou quebrariam o TSV e usa vírgula decimal em pt_BR", () => {
    const tables = structuredClone(lab.tables);
    expect(inputBlocks(structure, tables).length).toBeGreaterThan(0);
    const fx = inputBlocks(structure, tables).find(
      (b) =>
        b.sheet === "Despesas compartilhadas" &&
        b.headers.includes("Câmbio BRL"),
    )!;
    expect(fx.tsv).toMatch(/\t\d+,\d\d\t/);
    expect(fx.tsv).not.toMatch(/\d\.\d/);
    for (const bad of ["=SOMA(A1)", "-2+3", "+55", "@x", "a\tb", "a\nb"]) {
      const copy = structuredClone(tables);
      copy["Pessoas"][1][1] = bad;
      expect(() => inputBlocks(structure, copy)).toThrow("unsafe_value");
    }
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
    const whole = Object.fromEntries(sheetSchemas.map((s) => [s.name, [[1]]]));
    // Nomes herdados de Object.prototype não são "duplicados".
    expect(
      code({
        valueRanges: [
          { range: "'constructor'!A1", values: [[1]] },
          ...Object.entries(whole).map(([n, v]) => ({
            range: `'${n}'!A1`,
            values: v,
          })),
        ],
      }),
    ).toBe("ok");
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
