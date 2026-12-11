import type { DiagnosticLocation } from "../../domain/availability";

/** 1 → A, 27 → AA (coluna física da planilha). */
export function columnLetters(column: number): string {
  let n = column;
  let out = "";
  while (n > 0) {
    out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** Referência A1 comprovada (`C2`), só linha (`2`) ou só coluna (`C`); `null` se nada é comprovável. */
export function locationRef(location: DiagnosticLocation): string | null {
  const column = location.column ? columnLetters(location.column) : "";
  const row = location.row ? String(location.row) : "";
  return column + row || null;
}
