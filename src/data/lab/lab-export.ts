import { READ_LIMITS } from "../sheets/read-sheet-values";
import { sheetSchemas } from "../sheets/schema";
import {
  columnLetter,
  inputRuns,
  isAutoHeader,
  type StructureManifest,
} from "./lab-manifest";

/**
 * Pontes de arquivo para o procedimento N2 (#162/#163), sem rede e sem credenciais:
 * (1) exporta, por aba, SOMENTE as colunas de entrada em TSV para o operador colar na sandbox
 * sintética; (2) converte a resposta salva de `values.batchGet` (UNFORMATTED_VALUE) nas tabelas
 * que o adaptador lê, para conciliar Google × app × oráculo.
 */
export type InputBlock = {
  sheet: string;
  /** Célula inicial da colagem (ex.: `A2`); cada bloco é um trecho CONTÍGUO de colunas de entrada. */
  paste: string;
  headers: string[];
  tsv: string;
};
/**
 * Um bloco por trecho contíguo de colunas de entrada de cada aba. Colunas automáticas separam os
 * blocos e nunca são destino de colagem (colar sobre elas destruiria as fórmulas).
 */
export function inputBlocks(
  structure: StructureManifest,
  tables: Record<string, unknown[][]>,
): InputBlock[] {
  const blocks: InputBlock[] = [];
  for (const sheet of structure.sheets.filter(
    (s) => s.operational && s.headers,
  )) {
    const headers = sheet.headers!;
    for (const [from, to] of inputRuns(headers))
      blocks.push({
        sheet: sheet.name,
        paste: `${columnLetter(from)}2`,
        headers: headers.slice(from, to + 1),
        tsv: (tables[sheet.name] ?? [])
          .slice(1)
          .map((row) =>
            Array.from({ length: to - from + 1 }, (_, i) =>
              String(row[from + i] ?? "").replace(/[\t\r\n]/g, " "),
            ).join("\t"),
          )
          .join("\n"),
      });
  }
  return blocks;
}
/** Colunas de entrada de cada aba, em ordem, para o operador conferir o destino da colagem. */
export function inputColumnsOf(
  structure: StructureManifest,
): Record<string, string[]> {
  return Object.fromEntries(
    structure.sheets
      .filter((s) => s.operational && s.headers)
      .map((s) => [s.name, s.headers!.filter((h) => !isAutoHeader(h))]),
  );
}

export class ExportError extends Error {
  constructor(public readonly code: string) {
    super(`Invalid values export: ${code}`);
    this.name = "ExportError";
  }
}
/** Resposta de `spreadsheets.values.batchGet` → tabelas por nome de aba (sem truncar). */
export function tablesFromBatchGet(
  payload: unknown,
): Record<string, unknown[][]> {
  const ranges = (payload as { valueRanges?: unknown })?.valueRanges;
  if (!Array.isArray(ranges) || ranges.length === 0)
    throw new ExportError("no_value_ranges");
  if (
    new TextEncoder().encode(JSON.stringify(payload)).length > READ_LIMITS.bytes
  )
    throw new ExportError("too_large");
  const tables: Record<string, unknown[][]> = {};
  for (const item of ranges) {
    const { range, values } = item as { range?: unknown; values?: unknown };
    const match =
      typeof range === "string" ? /^'?((?:[^'!]|'')+)'?!/.exec(range) : null;
    if (!match || !Array.isArray(values)) throw new ExportError("bad_range");
    const name = match[1].replaceAll("''", "'");
    if (name in tables) throw new ExportError("duplicate_range");
    if (
      values.length > READ_LIMITS.rows ||
      values.some((r) => !Array.isArray(r) || r.length > READ_LIMITS.columns)
    )
      throw new ExportError("limits");
    tables[name] = values as unknown[][];
  }
  for (const schema of sheetSchemas)
    if (!tables[schema.name]) throw new ExportError(`missing_sheet`);
  return tables;
}
