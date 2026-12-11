import type { SheetKey } from "../../domain/availability";
import { contractFor, type FieldSpec, type FieldType } from "./contract";
import { cents, date, month, number, text, timestamp } from "./convert";

type Parser = (value: unknown) => string | number | null;
/** Conversores por tipo de campo do contrato; `raw` nunca é copiado ao registro. */
const parsers: Record<Exclude<FieldType, "raw">, Parser> = {
  text,
  number,
  cents,
  date,
  timestamp,
  month,
};

/**
 * `onFieldError` decide o destino de um campo que não converte (retorna o valor substituto);
 * sem ele o erro propaga (caminho estrito da fixture). O ID continua sempre estrito.
 */
export function mapRow(
  key: SheetKey,
  row: unknown[],
  onFieldError?: (spec: FieldSpec) => string | number | null,
): Record<string, string | number | null> {
  const id = text(row[0]);
  if (!id) throw new Error("Invalid ID");
  const record: Record<string, string | number | null> = { id };
  for (const spec of contractFor(key).fields) {
    if (spec.type === "raw" || spec.property === "id") continue;
    try {
      record[spec.property] = parsers[spec.type](row[spec.column]);
    } catch (error) {
      if (!onFieldError) throw error;
      record[spec.property] = onFieldError(spec);
    }
  }
  return record;
}
