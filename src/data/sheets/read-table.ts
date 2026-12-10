import type { SheetSchema } from "./header-contract";
import { projectRow, resolveHeaders, SchemaError } from "./header-contract";
import { mapRow } from "./mapping";

export type TableRead = {
  records: Record<string, string | number | null>[];
  /** Linhas projetadas no layout canônico (inclui campos `raw`), para validações brutas. */
  canonicalRows: unknown[][];
};

/**
 * Pipeline único de leitura de uma aba (#161/F1): resolução de cabeçalhos, projeção canônica,
 * erro de fórmula, mapeamento e unicidade de ID. Usado pelo caminho de produção (que isola a
 * aba em caso de erro) e pela fixture (que falha por inteiro). Lança `SchemaError` ou
 * `Error("formula_error" | "duplicate_id" | "invalid_row")`.
 */
export function readTable(
  schema: SheetSchema,
  rows: readonly unknown[],
): TableRead {
  if (!Array.isArray(rows[0]))
    throw new SchemaError({
      sheet: schema.name,
      field: null,
      category: "missing_header",
    });
  const resolved = resolveHeaders(schema, rows[0]);
  const records: TableRead["records"] = [];
  const canonicalRows: unknown[][] = [];
  const ids = new Set<string>();
  for (const inputRow of rows.slice(1)) {
    if (!Array.isArray(inputRow)) throw new Error("invalid_row");
    const row = projectRow(resolved, inputRow);
    canonicalRows.push(row);
    if (row[0] === "" || row[0] == null) continue;
    if (
      row.some(
        (value) =>
          typeof value === "string" &&
          /^#(REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|ERROR!)/.test(value),
      )
    )
      throw new Error("formula_error");
    const record = mapRow(schema.key, row);
    if (typeof record.id !== "string") throw new Error("invalid_row");
    if (ids.has(record.id)) throw new Error("duplicate_id");
    ids.add(record.id);
    records.push(record);
  }
  return { records, canonicalRows };
}
