import { LabTargetError, MOCK_ID } from "./lab-environment";
import type { SheetWriter } from "./lab-reset";
import {
  columnLetter,
  type FormulaSpec,
  type StructureManifest,
} from "./lab-manifest";
import { parseRange, type Cell } from "./lab-reset-plan";

/**
 * Sandbox em MEMÓRIA vinculada a um ID (#162): writer sintético usado pela CI e pelo laboratório
 * local. Modela o que importa para o reset: escrever numa coluna de fórmula DESTRÓI a fórmula
 * (como no Google), cada chamada confere o ID, e falhas podem ser injetadas. Não é emulador do
 * Google: valores derivados só existem se `materialize` os injetar (mock); recálculo real é N2.
 */
export type MemorySandbox = SheetWriter & {
  /** Registro das chamadas mutáveis ("clear <range>", "write <range>", ...). */
  readonly calls: readonly string[];
  /** Mock: injeta valores derivados (colunas automáticas) como se o Google os tivesse recalculado. */
  materialize(derived: Record<string, readonly (readonly unknown[])[]>): void;
  /** Leitura de uma aba como o adaptador a leria: cabeçalho + linhas com valores. */
  readTable(sheet: string): unknown[][];
  /** Ajusta/remove a falha injetada (n-ésima chamada mutável, 1-based, contando desde o início). */
  failOn(call: number | null): void;
  /** Nº de fórmulas destruídas por escrita indevida (deve ser 0). */
  readonly destroyedFormulas: number;
};
export type MemoryOptions = {
  spreadsheetId?: string;
  kind?: "mock" | "sandbox";
  structure: StructureManifest;
  /** Falha na n-ésima chamada mutável (1-based), para testar falha intermediária. */
  failOnCall?: number;
};

type SheetState = {
  headers: string[];
  cells: Map<string, Cell>;
  derived: Map<string, unknown>;
  formulas: Map<string, FormulaSpec>;
};
const key = (row: number, col: number) => `${row}:${col}`;

export function createMemorySandbox(options: MemoryOptions): MemorySandbox {
  const id = options.spreadsheetId ?? MOCK_ID;
  const kind = options.kind ?? "mock";
  const manifest = options.structure;
  const sheets = new Map<string, SheetState>();
  for (const sheet of manifest.sheets) {
    const aux = (sheet.auxiliary ?? []).flatMap((a) => a.headers);
    sheets.set(sheet.name, {
      headers: [...(sheet.headers ?? []), ...aux],
      cells: new Map(),
      derived: new Map(),
      formulas: new Map(
        (sheet.formulas ?? []).map((f) => [f.column, { ...f }]),
      ),
    });
  }
  const calls: string[] = [];
  let destroyed = 0;
  let failAt = options.failOnCall ?? null;
  const guard = (spreadsheetId: string, action: string, range: string) => {
    if (spreadsheetId !== id) throw new LabTargetError("writer_id_mismatch");
    calls.push(`${action} ${range}`);
    if (failAt === calls.length) throw new Error("injected_failure");
  };
  const target = (range: string) => {
    const parsed = parseRange(range);
    const state = parsed && sheets.get(parsed.sheet);
    if (!parsed || !state) throw new Error("invalid_range");
    return { parsed, state };
  };
  const touch = (state: SheetState, c1: number, c2: number) => {
    for (let c = c1; c <= c2; c++)
      if (state.formulas.delete(columnLetter(c))) destroyed++;
  };

  const writer: MemorySandbox = {
    kind,
    spreadsheetId: id,
    get calls() {
      return calls;
    },
    get destroyedFormulas() {
      return destroyed;
    },
    failOn(call) {
      failAt = call;
    },
    async readStructure() {
      return {
        ...structuredClone(manifest),
        provenance: { kind: "capture", label: `memory:${id}` },
        sheets: manifest.sheets.map((sheet) => {
          const state = sheets.get(sheet.name)!;
          return {
            ...structuredClone(sheet),
            headers: sheet.headers ? [...state.headers] : null,
            formulas: sheet.formulas
              ? [...state.formulas.values()].map((f) => ({ ...f }))
              : null,
          };
        }),
      };
    },
    async clear(spreadsheetId, range) {
      guard(spreadsheetId, "clear", range);
      const { parsed, state } = target(range);
      touch(state, parsed.c1, parsed.c2);
      for (const cell of [...state.cells.keys()]) {
        const [r, c] = cell.split(":").map(Number);
        if (
          r >= parsed.r1 &&
          r <= parsed.r2 &&
          c >= parsed.c1 &&
          c <= parsed.c2
        )
          state.cells.delete(cell);
      }
    },
    async write(spreadsheetId, range, values) {
      guard(spreadsheetId, "write", range);
      const { parsed, state } = target(range);
      touch(state, parsed.c1, parsed.c2);
      values.forEach((row, i) =>
        row.forEach((value, j) => {
          if (value === "" || value === null)
            state.cells.delete(key(parsed.r1 + i, parsed.c1 + j));
          else state.cells.set(key(parsed.r1 + i, parsed.c1 + j), value);
        }),
      );
    },
    async writeFormulas(spreadsheetId, range, formulas) {
      guard(spreadsheetId, "formula", range);
      const { parsed, state } = target(range);
      const column = columnLetter(parsed.c1);
      const previous = manifest.sheets
        .find((s) => s.name === parsed.sheet)
        ?.formulas?.find((f) => f.column === column);
      state.formulas.set(column, {
        column,
        formula: formulas[0][0],
        range: previous?.range ?? null,
      });
    },
    materialize(derived) {
      if (kind !== "mock") throw new LabTargetError("materialize_mock_only");
      for (const [name, rows] of Object.entries(derived)) {
        const state = sheets.get(name);
        if (!state) continue;
        state.derived.clear();
        rows.slice(1).forEach((row, i) =>
          row.forEach((value, c) => {
            if (
              value !== null &&
              value !== "" &&
              state.formulas.has(columnLetter(c))
            )
              state.derived.set(key(i + 2, c), value);
          }),
        );
      }
    },
    readTable(name) {
      const state = sheets.get(name);
      if (!state) throw new Error("unknown_sheet");
      let last = 1;
      for (const k of [...state.cells.keys(), ...state.derived.keys()])
        last = Math.max(last, Number(k.split(":")[0]));
      const rows: unknown[][] = [[...state.headers]];
      for (let r = 2; r <= last; r++)
        rows.push(
          state.headers.map((_, c) =>
            state.formulas.has(columnLetter(c))
              ? (state.derived.get(key(r, c)) ?? "")
              : (state.cells.get(key(r, c)) ?? ""),
          ),
        );
      return rows;
    },
  };
  return writer;
}
