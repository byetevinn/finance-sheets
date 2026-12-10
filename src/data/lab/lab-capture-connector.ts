import { CAPTURE_FIELDS } from "./lab-capture-api";
import { CaptureError, isSensitive } from "./lab-capture";
import { rec, type Raw } from "./lab-capture-grid";
import { columnIndex } from "./lab-manifest";

/**
 * Envelope sanitizado do CONECTOR (#162/F12). O conector observado devolve só
 * `data:[{rowData}]`, sem `startRow`/`startColumn` (origem zero omitida) nem metadados de
 * linha/coluna. Esta rota aceita essa forma SOMENTE com envelope que registre a requisição
 * efetivamente feita (aba, intervalo A1 da grade inteira, máscara prevista, dimensões) e com a
 * declaração explícita do operador (`--declare-whole-sheet`). A origem (A1) é provada pelo
 * intervalo do envelope, nunca inventada pela ferramenta; metadados de linha/coluna presentes
 * seguem o caminho provado (e, se inconsistentes, não viram declaração). Falha fechada:
 * qualquer divergência rejeita a captura inteira com código técnico.
 *
 *   { "envelope": "connector-v1", "sheet": "<Aba>", "range": "A1:Z1500", "fields": <CAPTURE_FIELDS>,
 *     "grid": { "rows": 1500, "columns": 26 }, "locale": "pt_BR", "timeZone": "America/Sao_Paulo",
 *     "data": [ { "rowData": [ ... ] } ] }
 */
export const CONNECTOR_ENVELOPE = "connector-v1";
const KEYS = [
  "envelope",
  "sheet",
  "range",
  "fields",
  "grid",
  "locale",
  "timeZone",
  "data",
];
const bad = (code: string): never => {
  throw new CaptureError(code);
};
export const isConnectorEnvelope = (value: unknown): boolean =>
  rec(value).envelope !== undefined;

/** Envelope → resposta no formato de `spreadsheets.get` (uma aba, um bloco na origem). */
export function connectorToPayload(input: unknown): Raw {
  const env = rec(input);
  if (Object.keys(env).some((k) => !KEYS.includes(k)))
    bad("envelope_fields_unknown");
  if (env.envelope !== CONNECTOR_ENVELOPE) bad("envelope_version");
  const sheet = env.sheet;
  if (typeof sheet !== "string" || !sheet || sheet.length > 100)
    bad("envelope_sheet");
  if (isSensitive(sheet as string)) bad("sensitive_content");
  if (env.fields !== CAPTURE_FIELDS) bad("envelope_mask");
  const grid = rec(env.grid);
  const { rows, columns } = grid;
  if (
    !Number.isSafeInteger(rows) ||
    !Number.isSafeInteger(columns) ||
    (rows as number) < 1 ||
    (columns as number) < 1
  )
    bad("envelope_grid");
  // Intervalo A1 da grade INTEIRA, opcionalmente prefixado pelo nome da MESMA aba.
  const match = /^(?:'((?:[^']|'')+)'!)?A1:([A-Z]{1,3})(\d+)$/.exec(
    typeof env.range === "string" ? env.range : "",
  );
  if (!match) bad("envelope_range");
  const [, prefix, last, lastRow] = match!;
  if (prefix !== undefined && prefix.replaceAll("''", "'") !== sheet)
    bad("envelope_sheet_mismatch");
  if (columnIndex(last) + 1 !== columns || Number(lastRow) !== rows)
    bad("envelope_range_partial");
  for (const key of ["locale", "timeZone"] as const)
    if (env[key] !== undefined && typeof env[key] !== "string")
      bad("envelope_environment");
  // Exatamente um bloco: ausente = nada foi lido; vários = sobreposição/duplicidade.
  if (!Array.isArray(env.data) || env.data.length !== 1) bad("envelope_block");
  const block = rec((env.data as unknown[])[0]);
  for (const key of ["startRow", "startColumn"])
    if (block[key] !== undefined && block[key] !== 0) bad("envelope_offset");
  if (block.rowData !== undefined && !Array.isArray(block.rowData))
    bad("envelope_rows");
  return {
    properties: { locale: env.locale, timeZone: env.timeZone },
    sheets: [
      {
        properties: {
          title: sheet,
          sheetType: "GRID",
          gridProperties: { rowCount: rows, columnCount: columns },
        },
        // Origem provada pelo intervalo A1 do envelope; a declaração do operador decide a cobertura.
        data: [
          {
            ...block,
            startRow: 0,
            startColumn: 0,
            rowData: block.rowData ?? [],
          },
        ],
      },
    ],
  };
}

/**
 * Normaliza as entradas da CLI: envelopes viram respostas de uma aba; arquivos no formato da API
 * seguem inalterados. Envelope exige `--declare-whole-sheet` e aba única por envelope.
 */
export function normalizeCaptureInputs(
  inputs: unknown[],
  declared: boolean,
): unknown[] {
  const seen = new Set<string>();
  return inputs.map((input) => {
    if (!isConnectorEnvelope(input)) return input;
    if (!declared) bad("declaration_required");
    const payload = connectorToPayload(input);
    const name = (rec((payload.sheets as Raw[])[0].properties) as Raw)
      .title as string;
    if (seen.has(name)) bad("envelope_duplicate");
    seen.add(name);
    return payload;
  });
}
