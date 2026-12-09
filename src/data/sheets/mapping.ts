import type { SheetKey } from "../../domain/availability";
import { contractFor, type FieldType } from "./contract";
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

export function mapRow(
  key: SheetKey,
  row: unknown[],
): Record<string, string | number | null> {
  const id = text(row[0]);
  if (!id) throw new Error("Invalid ID");
  const record: Record<string, string | number | null> = { id };
  for (const spec of contractFor(key).fields) {
    if (spec.type === "raw" || spec.property === "id") continue;
    record[spec.property] = parsers[spec.type](row[spec.column]);
  }
  return record;
}
