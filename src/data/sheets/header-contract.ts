import { contractFor, type EntityContract } from "./contract";

export type SheetSchema = Pick<EntityContract, "key" | "name" | "headers">;
export type SchemaCategory =
  | "missing_header"
  | "missing_field"
  | "duplicate_field"
  | "ambiguous_table"
  | "unsupported_version";
export type SchemaDiagnostic = {
  sheet: string;
  field: string | null;
  category: SchemaCategory;
};
export class SchemaError extends Error {
  constructor(public readonly diagnostic: SchemaDiagnostic) {
    super(
      `Incompatible header: ${diagnostic.sheet} (${diagnostic.category}${diagnostic.field ? `: ${diagnostic.field}` : ""})`,
    );
    this.name = "SchemaError";
  }
}

const auxiliary = [
  "ID pessoa",
  "Pessoa",
  "Grupo / dívida",
  "Saldo",
  "Situação",
  "Atenção (valor)",
  "Composição",
  "ID unidade",
];
const versionPrefix = "Finance Sheets schema v";

function entityContract(schema: SheetSchema) {
  return contractFor(schema.key).fields;
}

export type ResolvedHeaders = {
  sheet: string;
  key: string;
  version: 1;
  indexes: readonly (number | null)[];
};

function fail(
  sheet: string,
  field: string | null,
  category: SchemaCategory,
): never {
  throw new SchemaError({ sheet, field, category });
}

export function resolveHeaders(
  schema: SheetSchema,
  header: readonly unknown[],
): ResolvedHeaders {
  if (!header.length) fail(schema.name, null, "missing_header");
  const headers = header.map((value) =>
    typeof value === "string" ? value.normalize("NFC").trim() : "",
  );
  const versions = headers.filter((value) => value.startsWith(versionPrefix));
  if (
    versions.length > 1 ||
    versions.some((value) => value !== `${versionPrefix}1`)
  )
    fail(schema.name, null, "unsupported_version");

  const excluded = new Set<number>();
  if (schema.key === "debtGroups") {
    const starts: number[] = [];
    headers.forEach((_, index) => {
      if (auxiliary.every((value, offset) => headers[index + offset] === value))
        starts.push(index);
    });
    if (starts.length > 1) fail(schema.name, null, "ambiguous_table");
    if (starts.length === 1)
      auxiliary.forEach((_, offset) => excluded.add(starts[0] + offset));
    const auxiliaryMarkers = [
      "Pessoa",
      "Grupo / dívida",
      "Saldo",
      "Situação",
      "Atenção (valor)",
      "Composição",
      "ID unidade",
    ];
    if (
      headers.some(
        (value, index) =>
          auxiliaryMarkers.includes(value) && !excluded.has(index),
      )
    )
      fail(schema.name, null, "ambiguous_table");
  }
  const specs = new Map(
    entityContract(schema).map((spec) => [spec.column, spec] as const),
  );
  const indexes = schema.headers.map((label, position) => {
    const spec = specs.get(position);
    const field = spec?.property;
    const candidates = [label, ...(spec?.aliases ?? [])].map((s) =>
      s.normalize("NFC").trim(),
    );
    const matches: number[] = [];
    headers.forEach((value, index) => {
      if (!excluded.has(index) && candidates.includes(value))
        matches.push(index);
    });
    if (matches.length > 1)
      fail(schema.name, field ?? label, "duplicate_field");
    if (!matches.length && spec && !spec.optional)
      fail(schema.name, spec.property, "missing_field");
    return matches[0] ?? null;
  });
  return { sheet: schema.name, key: schema.key, version: 1, indexes };
}

export function projectRow(
  resolved: ResolvedHeaders,
  row: readonly unknown[],
): unknown[] {
  return resolved.indexes.map((index) =>
    index === null ? undefined : row[index],
  );
}
