import { ExportError } from "./lab-export";
import { columnIndex, type SheetStructure } from "./lab-manifest";
import { inputRunsOf } from "./lab-protection";

/**
 * Preflight das validações de dados OBSERVADAS contra as entradas fictícias a colar: nenhum valor
 * de coluna de entrada pode violar uma regra estrita da captura. Falha fechada: condição ou
 * referência que não sabemos avaliar numa coluna de entrada bloqueia (nunca é ignorada). Só
 * ONE_OF_LIST e ONE_OF_RANGE (intervalo de OUTRA coluna de entrada da mesma carga) são avaliados;
 * `strict: false` apenas avisa no Google e não bloqueia. Nada é alterado nem inferido.
 */
type Tables = Record<string, unknown[][]>;
const text = (value: unknown): string => String(value ?? "");
const RANGE_REF =
  /^=(?:'((?:[^']|'')+)'|([^!']+))!\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/;
const ROWS = /^(\d+):(\d+)$/;

function fail(code: string, detail: string): never {
  throw new ExportError(code, detail);
}

export function assertInputsSatisfyValidations(
  contract: readonly SheetStructure[],
  observed: readonly SheetStructure[],
  tables: Tables,
): void {
  const inputCols = new Map<string, Set<number>>();
  for (const sheet of contract.filter((s) => s.operational)) {
    const seen = observed.filter((s) => s.name === sheet.name);
    const cols = new Set<number>();
    for (const [from, to] of inputRunsOf(sheet, seen))
      for (let c = from; c <= to; c++) cols.add(c);
    inputCols.set(sheet.name, cols);
  }
  const allowedFor = (reference: string, where: string): Set<string> => {
    const m = RANGE_REF.exec(reference);
    if (!m || m[3] !== m[5]) fail("input_validation_unverifiable", where);
    const sheet = (m![1] ?? m![2]).replaceAll("''", "'");
    const col = columnIndex(m![3]);
    if (!inputCols.get(sheet)?.has(col))
      fail("input_validation_unverifiable", where);
    const [from, to] = [Number(m![4]), Number(m![6])];
    const rows = tables[sheet] ?? [];
    const out = new Set<string>();
    for (let r = Math.max(from, 2); r <= Math.min(to, rows.length); r++) {
      const value = text(rows[r - 1]?.[col]);
      if (value !== "") out.add(value);
    }
    return out;
  };
  for (const sheet of observed) {
    const cols = inputCols.get(sheet.name);
    if (!cols) continue;
    const rows = tables[sheet.name] ?? [];
    for (const rule of sheet.validations ?? []) {
      const col = columnIndex(rule.column);
      if (!cols.has(col)) continue;
      const where = `${sheet.name}!${rule.column}`;
      if (rule.strict === false) continue;
      const span = rule.range ? ROWS.exec(rule.range) : null;
      if (!span) fail("input_validation_unverifiable", where);
      let accepts: (value: string) => boolean;
      if (rule.condition === "ONE_OF_LIST") {
        const list = new Set(rule.values);
        accepts = (value) => list.has(value);
      } else if (
        rule.condition === "ONE_OF_RANGE" &&
        rule.values.length === 1
      ) {
        const allowed = allowedFor(rule.values[0], where);
        accepts = (value) => allowed.has(value);
      } else fail("input_validation_unverifiable", where);
      const bad: number[] = [];
      for (
        let r = Math.max(Number(span![1]), 2);
        r <= Math.min(Number(span![2]), rows.length);
        r++
      ) {
        const value = text(rows[r - 1]?.[col]);
        if (value !== "" && !accepts(value)) bad.push(r);
      }
      if (bad.length)
        fail(
          "input_validation_violation",
          `${where} (${bad.length} células, 1ª linha ${bad[0]})`,
        );
    }
  }
}
