import { mappings } from "./mapping";
import { sheetSchemas } from "./schema";

export type SheetSchema = (typeof sheetSchemas)[number];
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

// Fields whose absence cannot hide a financial value, a relationship, or its interpretation.
const optional: Record<string, readonly string[]> = {
  people: ["name", "nickname", "notes"],
  debts: ["description", "category", "originDate"],
  debtGroups: ["name", "kind"],
  agreements: ["notes"],
  installments: [],
  receipts: ["method"],
  payables: ["description"],
  payments: ["method"],
  events: [
    "name",
    "kind",
    "origin",
    "destination",
    "startDate",
    "endDate",
    "itinerary",
    "notes",
  ],
  participants: ["name"],
  expenses: ["description", "date", "method"],
  splits: [],
  settlements: [],
  history: ["recordedAt", "effectiveDate", "kind", "before", "after", "notes"],
};

// The reference schema labels the same installment ID as optional in Recebimentos.
const aliases: Record<string, Record<string, readonly string[]>> = {
  receipts: { installmentId: ["ID parcela"] },
};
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
  const usedFields = new Map<number, string>([[0, "id"]]);
  for (const [field, position] of mappings[schema.key])
    usedFields.set(position, field);
  if (schema.key === "debts") usedFields.set(1, "sharedExpenseId");
  if (schema.key === "history") {
    usedFields.set(5, "previousVersion");
    usedFields.set(6, "newVersion");
    usedFields.set(9, "balanceBefore");
    usedFields.set(10, "balanceAfter");
    usedFields.set(11, "principalAdjustment");
  }
  if (schema.key === "installments") usedFields.set(16, "groupId");
  if (schema.key === "receipts") usedFields.set(9, "groupId");
  const indexes = schema.headers.map((label, position) => {
    const field = usedFields.get(position);
    const candidates = [
      label,
      ...(field ? (aliases[schema.key]?.[field] ?? []) : []),
    ].map((s) => s.normalize("NFC").trim());
    const matches: number[] = [];
    headers.forEach((value, index) => {
      if (!excluded.has(index) && candidates.includes(value))
        matches.push(index);
    });
    if (matches.length > 1)
      fail(schema.name, field ?? label, "duplicate_field");
    if (!matches.length && field && !optional[schema.key]?.includes(field))
      fail(schema.name, field, "missing_field");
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
