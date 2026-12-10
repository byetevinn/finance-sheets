import type {
  AuxiliaryArea,
  FormatSpec,
  FormulaSpec,
  GridSize,
  SheetStructure,
  StructureManifest,
  ValidationSpec,
} from "./lab-manifest";

/**
 * Importação de captura estrutural SANITIZADA (#162/F6). Formato estrito: só metadados
 * (cabeçalhos, fórmulas, validações, formatos, intervalos, locale/fuso). Rejeita campos
 * desconhecidos, tamanhos excessivos, referências externas/identificadores nas fórmulas e
 * qualquer tentativa de declarar-se "documentado". Nunca contém valores de células.
 */
export class CaptureError extends Error {
  constructor(public readonly code: string) {
    super(`Invalid structure capture: ${code}`);
    this.name = "CaptureError";
  }
}
export const CAPTURE_LIMITS = {
  sheets: 64,
  columns: 256,
  /**
   * Regras por aspecto e aba. Fórmulas por linha (uma regra `n:n` por linha) exigem espaço para a
   * grade inteira (≤ 10.000 linhas × colunas); o teto é explícito (#81), nunca truncamento silencioso.
   */
  rules: 65536,
  /** Regras somadas de todas as abas e aspectos. */
  totalRules: 262144,
  list: 500,
  text: 2000,
  bytes: 32 * 1024 * 1024,
} as const;

// Referências que não devem ir para Git: URLs, planilhas externas, e-mails, IDs/tokens longos.
const SENSITIVE =
  /https?:\/\/|docs\.google|IMPORTRANGE|IMPORTDATA|IMPORTXML|IMPORTHTML|@[\w-]+\.\w|[A-Za-z0-9_-]{30,}/i;
export const isSensitive = (text: string): boolean => SENSITIVE.test(text);

type Raw = Record<string, unknown>;
const bad = (code: string): never => {
  throw new CaptureError(code);
};
const obj = (value: unknown, code: string): Raw =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : bad(code);
function only(value: Raw, keys: readonly string[], code: string) {
  if (Object.keys(value).some((k) => !keys.includes(k))) bad(code);
}
function text(
  value: unknown,
  code: string,
  max: number = CAPTURE_LIMITS.text,
): string {
  if (typeof value !== "string" || value.length > max) return bad(code);
  if (isSensitive(value)) return bad("sensitive_content");
  return value;
}
function nullableText(value: unknown, code: string): string | null {
  return value === null ? null : text(value, code);
}
function list<T>(
  value: unknown,
  code: string,
  max: number,
  map: (item: unknown) => T,
): T[] {
  if (!Array.isArray(value) || value.length > max) return bad(code);
  return value.map(map);
}
const nullable = <T>(
  value: unknown,
  code: string,
  max: number,
  map: (item: unknown) => T,
) => (value === null ? null : list(value, code, max, map));
const validRows = (value: string): boolean => {
  const match = /^([1-9]\d*):([1-9]\d*)$/.exec(value);
  return !!match && Number(match[1]) <= Number(match[2]);
};
const range = (value: unknown, code: string): string | null =>
  value === undefined || value === null
    ? null
    : typeof value === "string" && validRows(value)
      ? value
      : bad(code);
/** Booleano opcional: ausente = não especificado/desconhecido (nunca `false`). */
const flag = (rule: Raw, key: "strict" | "showCustomUi") =>
  rule[key] === undefined
    ? {}
    : typeof rule[key] === "boolean"
      ? { [key]: rule[key] as boolean }
      : bad("validation");
const column = (value: unknown, code: string): string =>
  typeof value === "string" && /^[A-Z]{1,3}$/.test(value) ? value : bad(code);

function parseGrid(value: unknown): GridSize | null {
  if (value === null) return null;
  const grid = obj(value, "grid");
  only(grid, ["rows", "columns"], "grid");
  const { rows, columns } = grid;
  if (
    !Number.isSafeInteger(rows) ||
    !Number.isSafeInteger(columns) ||
    (rows as number) < 1 ||
    (columns as number) < 1
  )
    bad("grid");
  return { rows: rows as number, columns: columns as number };
}
function parseSheet(value: unknown): SheetStructure {
  const sheet = obj(value, "sheet");
  only(
    sheet,
    [
      "name",
      "key",
      "operational",
      "headers",
      "end",
      "grid",
      "formulas",
      "validations",
      "formats",
      "auxiliary",
    ],
    "sheet_fields",
  );
  if (typeof sheet.operational !== "boolean") bad("sheet");
  const formulas = nullable(
    sheet.formulas,
    "formulas",
    CAPTURE_LIMITS.rules,
    (item): FormulaSpec => {
      const rule = obj(item, "formula");
      only(rule, ["column", "formula", "range"], "formula");
      return {
        column: column(rule.column, "formula"),
        formula: text(rule.formula, "formula"),
        range: range(rule.range, "formula"),
      };
    },
  );
  const validations = nullable(
    sheet.validations,
    "validations",
    CAPTURE_LIMITS.rules,
    (item): ValidationSpec => {
      const rule = obj(item, "validation");
      only(
        rule,
        ["column", "condition", "values", "strict", "showCustomUi", "range"],
        "validation",
      );
      return {
        column: column(rule.column, "validation"),
        condition: text(rule.condition, "validation_condition", 60),
        ...flag(rule, "strict"),
        ...flag(rule, "showCustomUi"),
        values: list(rule.values, "validation", CAPTURE_LIMITS.list, (v) =>
          text(v, "validation"),
        ),
        range: range(rule.range, "validation"),
      };
    },
  );
  const formats = nullable(
    sheet.formats,
    "formats",
    CAPTURE_LIMITS.rules,
    (item): FormatSpec => {
      const rule = obj(item, "format");
      only(rule, ["column", "type", "pattern", "range"], "format");
      return {
        column: column(rule.column, "format"),
        type: text(rule.type, "format", 40),
        pattern: nullableText(rule.pattern, "format"),
        range: range(rule.range, "format"),
      };
    },
  );
  const auxiliary = nullable(
    sheet.auxiliary,
    "auxiliary",
    16,
    (item): AuxiliaryArea => {
      const area = obj(item, "auxiliary");
      only(area, ["range", "headers"], "auxiliary");
      if (
        typeof area.range !== "string" ||
        !/^[A-Z]{1,3}1:[A-Z]{1,3}1$/.test(area.range)
      )
        bad("auxiliary");
      return {
        range: area.range as string,
        headers: list(area.headers, "auxiliary", CAPTURE_LIMITS.columns, (h) =>
          text(h, "auxiliary", 200),
        ),
      };
    },
  );
  return {
    name: text(sheet.name, "sheet_name", 100),
    key: null,
    operational: sheet.operational as boolean,
    headers: nullable(sheet.headers, "headers", CAPTURE_LIMITS.columns, (h) =>
      text(h, "headers", 200),
    ),
    end:
      sheet.end === null || sheet.end === undefined
        ? null
        : column(sheet.end, "end"),
    grid: parseGrid(sheet.grid ?? null),
    formulas,
    validations,
    formats,
    auxiliary,
  };
}

/** Valida e converte uma captura sanitizada (JSON já decodificado) em manifesto. */
export function parseStructureCapture(input: unknown): StructureManifest {
  const root = obj(input, "root");
  only(
    root,
    ["version", "provenance", "locale", "timeZone", "sheets"],
    "root_fields",
  );
  if (root.version !== 2) bad("version");
  const provenance = obj(root.provenance, "provenance");
  only(provenance, ["kind", "label", "coverage"], "provenance");
  if (provenance.kind !== "capture") bad("not_a_capture");
  const label = text(provenance.label, "label", 64);
  // `declared`: cobertura da grade declarada pelo operador (resposta sem rowMetadata/columnMetadata).
  if (provenance.coverage !== undefined && provenance.coverage !== "declared")
    bad("coverage");
  if (!/^[a-z0-9._:-]{1,64}$/.test(label)) bad("label");
  const sheets = list(root.sheets, "sheets", CAPTURE_LIMITS.sheets, parseSheet);
  const total = sheets.reduce(
    (n, s) =>
      n +
      (s.formulas?.length ?? 0) +
      (s.validations?.length ?? 0) +
      (s.formats?.length ?? 0),
    0,
  );
  if (total > CAPTURE_LIMITS.totalRules) bad("rules_exceed_limit");
  return {
    version: 2,
    provenance: {
      kind: "capture",
      label,
      ...(provenance.coverage === "declared" ? { coverage: "declared" } : {}),
    },
    locale: nullableText(root.locale, "locale"),
    timeZone: nullableText(root.timeZone, "timeZone"),
    sheets,
  };
}
export function parseStructureCaptureText(raw: string): StructureManifest {
  if (new TextEncoder().encode(raw).length > CAPTURE_LIMITS.bytes)
    bad("too_large");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return bad("invalid_json");
  }
  return parseStructureCapture(json);
}
export function serializeStructure(manifest: StructureManifest): string {
  return JSON.stringify(manifest, null, 2) + "\n";
}
