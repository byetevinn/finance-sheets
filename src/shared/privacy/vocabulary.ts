/**
 * Vocabulary documented in docs/data/schema-google-sheets.md. Values outside it are treated as free
 * text when personal identification is hidden. No new enum is introduced: this only lists what the
 * schema document already names.
 */
const norm = (v: string) => v.trim().toLocaleLowerCase("pt-BR");

const HISTORY_KINDS = new Set(
  [
    "Criação",
    "Agrupamento",
    "Recebimento",
    "Correção",
    "Divisão de despesa",
    "Definição de prazo",
    "Renegociação",
    "Ajuste de principal",
    "Perdão",
    "Cancelamento",
  ].map(norm),
);
const MODALITIES = new Set(["parcelado", "flexível", "sem acordo"]);
const AGREEMENT_STATES = new Set(["ativo"]);

const keep = (value: string | null, set: Set<string>) =>
  value !== null && set.has(norm(value)) ? value : null;

export const recognizedHistoryKind = (v: string | null) =>
  keep(v, HISTORY_KINDS);
export const recognizedModality = (v: string | null) => keep(v, MODALITIES);
export const recognizedAgreementState = (v: string | null) =>
  keep(v, AGREEMENT_STATES);
