import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../lab/lab-capture-api";
import { ExportError, inputBlocks } from "../lab/lab-export";
import {
  buildExport,
  sandboxInputBlocks,
  structureDigest,
  verifyExport,
  type SandboxExportInput,
} from "../lab/lab-export-observed";
import type { SheetStructure, StructureManifest } from "../lab/lab-manifest";
import { generateLab } from "../lab/lab-seeds";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";
import { responses, shrink } from "./lab-capture-responses";

const lab = generateLab("basic");
const base = shrink(buildSyntheticStructure());
type Edit = (sheets: SheetStructure[]) => void;
/** Captura no formato real do parser (`end: null`, auxiliares nos cabeçalhos) a partir de uma estrutura editada. */
function capture(label: string, edit?: Edit): StructureManifest {
  const copy = structuredClone(base) as unknown as { sheets: SheetStructure[] };
  edit?.(copy.sheets);
  return captureFromSheetsApi(
    responses(copy as unknown as StructureManifest),
    label,
  );
}
const input = (
  observed = capture("sandbox-ficticia-2"),
  extra: Partial<SandboxExportInput> = {},
): SandboxExportInput => ({
  observed,
  baseline: capture("sandbox-ficticia-1"),
  confirmedLabel: "sandbox-ficticia-2",
  tables: lab.tables,
  ...extra,
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ExportError);
    return (error as ExportError).code;
  }
  return "no_error";
};
const sheetOf = (sheets: SheetStructure[], name: string) =>
  sheets.find((s) => s.name === name) as {
    -readonly [K in keyof SheetStructure]: SheetStructure[K];
  };

describe("exportação de carga com captura observada (#162/F10)", () => {
  it("captura real completa (end nulo, auxiliares nos cabeçalhos) gera os mesmos blocos de entrada do contrato", () => {
    const observed = capture("sandbox-ficticia-2");
    expect(observed.sheets.every((s) => s.end === null)).toBe(true);
    const groups = observed.sheets.find((s) => s.name === "Grupos de dívidas")!;
    expect(groups.auxiliary?.length).toBeGreaterThan(0);
    const blocks = sandboxInputBlocks(input(observed));
    const mock = inputBlocks(buildSyntheticStructure(), lab.tables);
    expect(blocks).toEqual(mock);
    expect(blocks.some((b) => b.sheet === "Dívidas" && b.paste === "A2")).toBe(
      true,
    );
  });
  it("fórmula em Dívidas!A (entrada) na captura observada ou na baseline bloqueia", () => {
    const formula: Edit = (sheets) => {
      sheetOf(sheets, "Dívidas").formulas = [
        ...sheetOf(sheets, "Dívidas").formulas!,
        { column: "A", formula: "=SINTETICO(A)", range: "2:2" },
      ];
    };
    expect(
      code(() =>
        sandboxInputBlocks(input(capture("sandbox-ficticia-2", formula))),
      ),
    ).toBe("input_column_conflict");
    expect(
      code(() =>
        sandboxInputBlocks(
          input(undefined, {
            baseline: capture("sandbox-ficticia-1", formula),
          }),
        ),
      ),
    ).toBe("input_column_conflict");
  });
  it("recusa captura incompleta, sintética, não confirmada, dependente da baseline ou com ambiente/grade/ordem divergentes", () => {
    const sample = captureFromSheetsApi(
      responses(base, () => false),
      "sandbox-ficticia-2",
    );
    expect(code(() => sandboxInputBlocks(input(sample)))).toBe(
      "observed_incomplete",
    );
    expect(
      code(() => sandboxInputBlocks(input(undefined, { baseline: sample }))),
    ).toBe("baseline_incomplete");
    expect(
      code(() => sandboxInputBlocks(input(buildSyntheticStructure()))),
    ).toBe("observed_synthetic");
    expect(
      code(() =>
        sandboxInputBlocks(input(undefined, { confirmedLabel: undefined })),
      ),
    ).toBe("destination_not_confirmed");
    expect(
      code(() =>
        sandboxInputBlocks(input(undefined, { confirmedLabel: "outro" })),
      ),
    ).toBe("destination_not_confirmed");
    expect(
      code(() =>
        sandboxInputBlocks(
          input(capture("sandbox-ficticia-1"), {
            confirmedLabel: "sandbox-ficticia-1",
          }),
        ),
      ),
    ).toBe("baseline_not_independent");
    const swap: Edit = (sheets) => {
      const h = sheetOf(sheets, "Dívidas").headers as string[];
      [h[0], h[1]] = [h[1], h[0]];
    };
    expect(
      code(() =>
        sandboxInputBlocks(input(capture("sandbox-ficticia-2", swap))),
      ),
    ).toBe("observed_header_order");
    const noSheet = capture("sandbox-ficticia-2");
    const missing = {
      ...noSheet,
      sheets: noSheet.sheets.filter((s) => s.name !== "Pessoas"),
    };
    expect(code(() => sandboxInputBlocks(input(missing)))).toBe(
      "observed_sheet",
    );
    expect(
      code(() =>
        sandboxInputBlocks(
          input({ ...capture("sandbox-ficticia-2"), locale: "en_US" }),
        ),
      ),
    ).toBe("observed_environment");
    const full = capture("sandbox-ficticia-2");
    const tiny = {
      ...full,
      sheets: full.sheets.map((s) =>
        s.name === "Pessoas" ? { ...s, grid: { rows: 1, columns: 3 } } : s,
      ),
    };
    expect(code(() => sandboxInputBlocks(input(tiny)))).toBe("observed_grid");
  });
  it("drift estrutural entre baseline e observada bloqueia", () => {
    const drift: Edit = (sheets) => {
      const rule = sheets.find((s) => s.validations?.length)!;
      (rule as { validations: unknown }).validations = rule.validations!.map(
        (v) => ({ ...v, values: [...v.values, "EXTRA"] }),
      );
    };
    expect(
      code(() =>
        sandboxInputBlocks(input(capture("sandbox-ficticia-2", drift))),
      ),
    ).toBe("baseline_drift");
  });
  it("revalida antes da carga: índice, hashes e estrutura; arquivo antigo ou alterado é recusado", async () => {
    const data = input();
    const blocks = sandboxInputBlocks(data);
    const { index, files } = await buildExport(blocks, {
      evidence: "sandbox-n2",
      scenario: "basic",
      seed: lab.seed,
      volume: null,
      structureDigest: await structureDigest(data.observed),
      baselineDigest: await structureDigest(data.baseline),
      label: "sandbox-ficticia-2",
      coverage: "metadata",
    });
    const again = input(capture("sandbox-ficticia-2"));
    expect(await verifyExport(index, files, again)).toBeNull();
    const first = Object.keys(files)[0];
    expect(
      await verifyExport(
        index,
        { ...files, [first]: files[first] + "x" },
        again,
      ),
    ).toBe("file_mismatch");
    expect(
      await verifyExport(index, { ...files, "99-antigo.tsv": "x" }, again),
    ).toBe("extra_file");
    const moved: Edit = (sheets) => {
      sheetOf(sheets, "Pessoas").grid = { rows: 301, columns: 40 };
    };
    expect(
      await verifyExport(
        index,
        files,
        input(capture("sandbox-ficticia-3", moved), {
          confirmedLabel: "sandbox-ficticia-3",
        }),
      ),
    ).toBe("structure_changed");
    expect(
      await verifyExport({ ...index, evidence: "mock" }, files, again),
    ).toBe("not_sandbox_export");
  });
});
