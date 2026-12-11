import { CaptureError, CAPTURE_LIMITS } from "./lab-capture";
import { READ_LIMITS } from "../sheets/read-sheet-values";

/**
 * Observação da grade de UMA aba a partir de `spreadsheets.get?includeGridData=true` (#162/F8).
 * Só é "provado" o que os metadados de linha/coluna do próprio bloco delimitam: a extensão de um
 * bloco é `startRow + rowMetadata.length` × `startColumn + columnMetadata.length`. Sem esses
 * metadados a extensão é desconhecida e o bloco não prova ausência de nada. A ausência de regra só
 * vale dentro de células de fato cobertas por algum bloco; amostragem (linhas 2/última) deixa as
 * regras desconhecidas. Confiança: a máscara `fields` usada pelo operador (CAPTURE_FIELDS) não é
 * verificável pela resposta; o procedimento a fixa e a documentação registra esse limite.
 */
export type Raw = Record<string, unknown>;
export const rec = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : {};
export const arr = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];
const bad = (code: string): never => {
  throw new CaptureError(code);
};

export type Block = { r0: number; c0: number; rows: number; cols: number };
export type ObservedGrid = {
  rows: number;
  columns: number;
  /** Células presentes com conteúdo observado, chave `linha:coluna` (base 0). */
  cells: Map<string, Raw>;
  blocks: Block[];
  /** Algum bloco só foi coberto por declaração do operador (sem rowMetadata/columnMetadata). */
  declared: boolean;
};
/**
 * Cobertura DECLARADA pelo operador, para respostas sem `rowMetadata`/`columnMetadata` (ex.: um
 * conector que devolve só `rowData/startRow/startColumn`). Nada é inventado: o bloco precisa
 * começar explicitamente em (0,0) e trazer UMA entrada de `rowData` por linha da grade
 * (`trailingEmptyRows` declara que as linhas finais ausentes estão vazias). Qualquer outro formato
 * (amostra, deslocado, truncado, com metadados inconsistentes) continua desconhecido.
 */
export type CoverageDeclaration = {
  wholeSheet: boolean;
  trailingEmptyRows: boolean;
};

const index = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : fallback;

export function newGrid(rows: unknown, columns: unknown): ObservedGrid {
  if (
    !Number.isSafeInteger(rows) ||
    !Number.isSafeInteger(columns) ||
    (rows as number) < 1 ||
    (columns as number) < 1
  )
    return bad("grid");
  if (
    (rows as number) > READ_LIMITS.rows ||
    (columns as number) > CAPTURE_LIMITS.columns
  )
    return bad("grid_exceeds_limits");
  return {
    rows: rows as number,
    columns: columns as number,
    cells: new Map(),
    blocks: [],
    declared: false,
  };
}

/** Acrescenta os blocos `data` de uma resposta; conflito entre observações é erro. */
export function addBlocks(
  grid: ObservedGrid,
  data: unknown,
  declaration?: CoverageDeclaration,
): void {
  for (const entry of arr(data)) {
    const block = rec(entry);
    const r0 = index(block.startRow);
    const c0 = index(block.startColumn);
    const rowData = arr(block.rowData);
    const rowMeta = arr(block.rowMetadata);
    const colMeta = arr(block.columnMetadata);
    // Extensão provada só pelos metadados; inconsistência = bloco sem prova (nada é coberto).
    const proven =
      rowMeta.length > 0 &&
      colMeta.length > 0 &&
      rowData.length <= rowMeta.length &&
      r0 + rowMeta.length <= grid.rows &&
      c0 + colMeta.length <= grid.columns;
    if (proven)
      grid.blocks.push({
        r0,
        c0,
        rows: rowMeta.length,
        cols: colMeta.length,
      });
    else if (
      declaration?.wholeSheet &&
      rowMeta.length === 0 &&
      colMeta.length === 0 &&
      block.startRow === 0 &&
      block.startColumn === 0 &&
      (rowData.length > 0 ||
        (declaration.trailingEmptyRows && "startRow" in block)) &&
      (rowData.length === grid.rows ||
        (declaration.trailingEmptyRows && rowData.length < grid.rows)) &&
      rowData.every((row) => arr(rec(row).values).length <= grid.columns)
    ) {
      grid.blocks.push({ r0: 0, c0: 0, rows: grid.rows, cols: grid.columns });
      grid.declared = true;
    }
    rowData.forEach((row, i) => {
      arr(rec(row).values).forEach((cell, j) => {
        const value = rec(cell);
        if (Object.keys(value).length === 0) return;
        const key = `${r0 + i}:${c0 + j}`;
        const previous = grid.cells.get(key);
        if (previous && JSON.stringify(previous) !== JSON.stringify(value))
          bad("conflicting_observation");
        grid.cells.set(key, value);
      });
    });
  }
}

/** Todas as células de [linhaIni, linhaFim) × [0, colunas) estão em algum bloco provado? */
export function covers(grid: ObservedGrid, from: number, to: number): boolean {
  for (let row = from; row < to; row++) {
    const spans = grid.blocks
      .filter((b) => row >= b.r0 && row < b.r0 + b.rows)
      .map((b): [number, number] => [b.c0, b.c0 + b.cols])
      .sort((a, b) => a[0] - b[0]);
    let reach = 0;
    for (const [start, end] of spans) {
      if (start > reach) break;
      reach = Math.max(reach, end);
    }
    if (reach < grid.columns) return false;
  }
  return true;
}
