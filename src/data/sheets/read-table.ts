import type { SheetSchema } from "./header-contract";
import { projectRow, resolveHeaders, SchemaError } from "./header-contract";
import { contractFor, type FieldSpec } from "./contract";
import { isDescriptive } from "./descriptive-fields";
import { mapRow } from "./mapping";

export type ReadIssue = {
  /** Linha física 1-based (cabeçalho = 1); `null` quando não comprovável. */
  row: number | null;
  /** Coluna física 1-based após resolução de cabeçalhos; `null` quando não comprovável. */
  column: number | null;
  field: string | null;
  category: "formula_error" | "invalid_row" | "duplicate_id" | "missing_id";
  /** `field`: só o campo descritivo foi isolado; `record`: o registro foi excluído. */
  scope: "record" | "field";
};

export type TableRead = {
  records: Record<string, string | number | null>[];
  /** Linhas projetadas no layout canônico (inclui campos `raw`), para validações brutas. */
  canonicalRows: unknown[][];
  /** Alinhados a `records`: linha canônica e linha física (1-based). */
  recordRows: unknown[][];
  rowNumbers: number[];
  /** Campo (inclusive `raw`) → coluna física 1-based. */
  columns: Record<string, number>;
  /** Somente no modo de isolamento (`strict: false`). */
  issues: ReadIssue[];
  /** IDs conhecidos excluídos (nunca expostos) e exclusões de identidade ilegível. */
  excludedIds: Set<string>;
  unknownExcluded: number;
  /** Linhas canônicas dos registros excluídos (para derivar vínculos); `unreadable` = linhas sem forma de linha. */
  excludedRows: unknown[][];
  unreadable: number;
};

const isBlank = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "");
/**
 * Evidência de registro preenchido: coluna de entrada ("(auto)" são fórmulas) cujo campo é valor
 * financeiro, data, vínculo, enumeração ou texto descritivo. Números e textos livres sem esse
 * papel (ex.: câmbio, moeda) podem ser padrões pré-preenchidos e não bastam como evidência.
 */
const isInputColumn = (schema: SheetSchema, c: number) => {
  if (/\(auto\)/i.test(schema.headers[c] ?? "")) return false;
  const spec = contractFor(schema.key).fields.find((f) => f.column === c);
  return (
    !!spec &&
    (["cents", "date", "timestamp", "month"].includes(spec.type) ||
      !!spec.ref ||
      !!spec.vocabulary ||
      isDescriptive(schema.key, spec))
  );
};

const FORMULA_ERROR = /^#(REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|ERROR!)/;

/**
 * Pipeline único de leitura de uma aba (#161/F1, #165): resolução de cabeçalhos, projeção
 * canônica, erro de fórmula, mapeamento e unicidade de ID. Com `strict` (padrão, fixture) lança
 * `SchemaError` ou `Error("formula_error" | "duplicate_id" | "invalid_row")` na primeira falha.
 * Com `strict: false` (produção) isola: campo descritivo inválido vira desconhecido; qualquer
 * outro defeito exclui apenas o registro (IDs duplicados excluem todas as ocorrências, sem
 * escolher vencedor) e é localizado em `issues`. Falhas de cabeçalho continuam lançando.
 */
export function readTable(
  schema: SheetSchema,
  rows: readonly unknown[],
  options: { strict?: boolean } = {},
): TableRead {
  const strict = options.strict !== false;
  if (!Array.isArray(rows[0]))
    throw new SchemaError({
      sheet: schema.name,
      field: null,
      category: "missing_header",
    });
  const resolved = resolveHeaders(schema, rows[0]);
  const fields = contractFor(schema.key).fields;
  const byColumn = new Map<number, FieldSpec>(fields.map((f) => [f.column, f]));
  const columns: Record<string, number> = {};
  for (const spec of fields) {
    const index = resolved.indexes[spec.column];
    if (index != null) columns[spec.property] = index + 1;
  }
  const physical = (spec: FieldSpec | undefined) =>
    spec ? (columns[spec.property] ?? null) : null;
  const issues: ReadIssue[] = [];
  const excludedIds = new Set<string>();
  let unknownExcluded = 0;
  let unreadable = 0;
  const excludedRows: unknown[][] = [];
  type Entry = {
    record: TableRead["records"][number];
    row: unknown[];
    rowNo: number;
    dead: boolean;
  };
  const entries: Entry[] = [];
  const canonicalRows: unknown[][] = [];
  const firstById = new Map<string, Entry>();
  const reported = new Set<Entry>();
  const exclude = (id: unknown, row?: unknown[]) => {
    if (row) excludedRows.push(row);
    if (typeof id === "string" && id && !FORMULA_ERROR.test(id))
      excludedIds.add(id);
    else unknownExcluded++;
  };

  rows.slice(1).forEach((inputRow, offset) => {
    const rowNo = offset + 2;
    if (!Array.isArray(inputRow)) {
      if (strict) throw new Error("invalid_row");
      issues.push({
        row: rowNo,
        column: null,
        field: null,
        category: "invalid_row",
        scope: "record",
      });
      unknownExcluded++;
      unreadable++;
      return;
    }
    const row = projectRow(resolved, inputRow);
    canonicalRows.push(row);
    if (isBlank(row[0])) {
      // Sem ID: linha vazia ou só de fórmulas pré-preenchidas ("(auto)") não é registro; qualquer
      // campo de entrada preenchido é um registro sem identidade e nunca pode sumir dos totais.
      if (!row.some((v, c) => c > 0 && isInputColumn(schema, c) && !isBlank(v)))
        return;
      if (strict) throw new Error("invalid_row");
      issues.push({
        row: rowNo,
        column: physical(byColumn.get(0)),
        field: "id",
        category: "missing_id",
        scope: "record",
      });
      unknownExcluded++;
      excludedRows.push(row);
      return;
    }
    let fatal = false;
    row.forEach((value, column) => {
      if (typeof value !== "string" || !FORMULA_ERROR.test(value)) return;
      if (strict) throw new Error("formula_error");
      const spec = byColumn.get(column);
      const descriptive =
        !!spec && column !== 0 && isDescriptive(schema.key, spec);
      issues.push({
        row: rowNo,
        column: physical(spec),
        field: spec?.property ?? null,
        category: "formula_error",
        scope: descriptive ? "field" : "record",
      });
      if (descriptive) row[column] = undefined;
      else fatal = true;
    });
    if (fatal) return exclude(row[0], row);
    let record: TableRead["records"][number];
    try {
      record = mapRow(
        schema.key,
        row,
        strict
          ? undefined
          : (spec) => {
              const descriptive = isDescriptive(schema.key, spec);
              issues.push({
                row: rowNo,
                column: physical(spec),
                field: spec.property,
                category: "invalid_row",
                scope: descriptive ? "field" : "record",
              });
              if (!descriptive) fatal = true;
              return null;
            },
      );
    } catch (error) {
      if (strict) throw error;
      issues.push({
        row: rowNo,
        column: physical(byColumn.get(0)),
        field: "id",
        category: "invalid_row",
        scope: "record",
      });
      return exclude(row[0], row);
    }
    if (fatal) return exclude(record.id, row);
    if (typeof record.id !== "string") throw new Error("invalid_row");
    const entry: Entry = { record, row, rowNo, dead: false };
    const first = firstById.get(record.id);
    if (first) {
      if (strict) throw new Error("duplicate_id");
      for (const item of [first, entry]) {
        item.dead = true;
        if (reported.has(item)) continue;
        reported.add(item);
        issues.push({
          row: item.rowNo,
          column: physical(byColumn.get(0)),
          field: "id",
          category: "duplicate_id",
          scope: "record",
        });
      }
      excludedIds.add(record.id);
    } else firstById.set(record.id, entry);
    entries.push(entry);
  });
  // Um ID também usado por linha excluída por defeito é ambíguo: nenhuma ocorrência vence.
  for (const entry of entries)
    if (!entry.dead && excludedIds.has(entry.record.id as string)) {
      entry.dead = true;
      issues.push({
        row: entry.rowNo,
        column: physical(byColumn.get(0)),
        field: "id",
        category: "duplicate_id",
        scope: "record",
      });
    }
  for (const entry of entries) if (entry.dead) excludedRows.push(entry.row);
  const live = entries.filter((entry) => !entry.dead);
  issues.sort((a, b) => (a.row ?? 0) - (b.row ?? 0));
  return {
    records: live.map((entry) => entry.record),
    canonicalRows,
    recordRows: live.map((entry) => entry.row),
    rowNumbers: live.map((entry) => entry.rowNo),
    columns,
    issues,
    excludedIds,
    unknownExcluded,
    excludedRows,
    unreadable,
  };
}
