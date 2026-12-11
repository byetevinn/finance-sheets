import { compareStructure } from "./lab-compare";
import { digestOf } from "./lab-authorization";
import { ExportError, inputBlocks, type InputBlock } from "./lab-export";
import { assertInputsSatisfyValidations } from "./lab-export-validations";
import {
  buildStructureManifest,
  coverageOf as manifestCoverage,
  isCompleteCoverage,
  LAB_LOCALE,
  LAB_TIME_ZONE,
  type StructureManifest,
} from "./lab-manifest";
import { contractWidth } from "./lab-protection";
import { SYNTHETIC_LABEL } from "./lab-synthetic-structure";

/**
 * Exportação de carga para a sandbox Google FICTÍCIA (N2): só com manifesto OBSERVADO completo
 * (formato do parser de captura real), baseline revisada independente e destino fictício
 * confirmado. Largura, cabeçalhos e `end` canônicos vêm SEMPRE do contrato (a captura real traz
 * `end: null` e cabeçalhos com áreas auxiliares); a captura só acrescenta proteções (fórmulas,
 * auxiliares) e é validada contra o contrato antes de gerar qualquer byte. A estrutura sintética
 * nunca autoriza colagem real: esta rota existe apenas para capturas (`provenance.kind=capture`).
 */
export const coverageOf = (m: StructureManifest): "metadata" | "declared" =>
  m.provenance.kind === "capture" && m.provenance.coverage === "declared"
    ? "declared"
    : "metadata";
const fail = (code: string): never => {
  throw new ExportError(code);
};

export type SandboxExportInput = {
  observed: StructureManifest;
  baseline: StructureManifest;
  /** Rótulo da captura observada digitado pelo operador: confirma o destino fictício. */
  confirmedLabel: string | undefined;
  tables: Record<string, unknown[][]>;
};

/** Manifesto sem a proveniência (rótulo), para comparar a MESMA estrutura em capturas distintas. */
const stable = (m: StructureManifest) => ({ ...m, provenance: null });
export const structureDigest = (m: StructureManifest): Promise<string> =>
  digestOf(stable(m));

function validateCapture(
  who: "observed" | "baseline",
  manifest: StructureManifest,
  tables: Record<string, unknown[][]>,
) {
  if (manifest.provenance.kind !== "capture") fail(`${who}_not_capture`);
  if (
    manifest.provenance.kind === "capture" &&
    manifest.provenance.label === SYNTHETIC_LABEL
  )
    fail(`${who}_synthetic`);
  if (!isCompleteCoverage(manifestCoverage(manifest)))
    fail(`${who}_incomplete`);
  if (manifest.locale !== LAB_LOCALE || manifest.timeZone !== LAB_TIME_ZONE)
    fail(`${who}_environment`);
  const contract = buildStructureManifest();
  for (const want of contract.sheets.filter((s) => s.operational)) {
    const found = manifest.sheets.filter((s) => s.name === want.name);
    if (found.length !== 1) fail(`${who}_sheet`);
    const sheet = found[0];
    const width = contractWidth(want);
    if (!sheet.headers || width < 0) fail(`${who}_headers`);
    // Ordem/posição: o contrato é prefixo exato dos cabeçalhos capturados (extras = auxiliares).
    if (want.headers!.some((h, i) => sheet.headers![i] !== h))
      fail(`${who}_header_order`);
    const rows = tables[want.name]?.length ?? 1;
    if (!sheet.grid || sheet.grid.columns < width || sheet.grid.rows < rows)
      fail(`${who}_grid`);
  }
}

/**
 * Valida tudo e devolve os blocos de colagem; lança `ExportError` (código técnico) sem produzir
 * saída em qualquer falha. Conflito de fórmula/auxiliar em coluna de entrada (em qualquer das
 * duas capturas) → `input_column_conflict`.
 */
export function sandboxInputBlocks(input: SandboxExportInput): InputBlock[] {
  const { observed, baseline, tables } = input;
  validateCapture("observed", observed, tables);
  validateCapture("baseline", baseline, tables);
  if (
    observed.provenance.kind !== "capture" ||
    input.confirmedLabel !== observed.provenance.label
  )
    fail("destination_not_confirmed");
  // Conflito de colunas (fórmula/auxiliar sobre entrada) tem precedência sobre o drift: é o achado acionável.
  const blocks = inputBlocks(buildStructureManifest(), tables, [
    baseline,
    observed,
  ]);
  const drift = compareStructure(baseline, observed);
  if (!drift.independent) fail("baseline_not_independent");
  if (drift.drifts.some((d) => d.severity === "error")) fail("baseline_drift");
  if (drift.notVerified.some((n) => n.operational)) fail("not_verified");
  // Preflight: as entradas fictícias precisam respeitar as validações estritas observadas.
  assertInputsSatisfyValidations(
    buildStructureManifest().sheets,
    observed.sheets,
    tables,
  );
  return blocks;
}

export type ExportIndex = {
  evidence: "sandbox-n2" | "mock";
  scenario: string;
  seed: number;
  volume: number | null;
  /** SHA-256 da estrutura observada (sem rótulo); revalidar antes da carga manual. */
  structureDigest: string | null;
  baselineDigest: string | null;
  label: string | null;
  /** `declared` = cobertura da grade declarada pelo operador (sem metadados da API). */
  coverage: "metadata" | "declared" | null;
  blocks: {
    file: string;
    sheet: string;
    paste: string;
    columns: string[];
    sha256: string;
  }[];
};

const fileName = (b: InputBlock, i: number) =>
  `${String(i + 1).padStart(2, "0")}-${b.sheet.replace(/[^\p{L}\p{N}]+/gu, "-")}-${b.paste}.tsv`;

/** Monta índice e conteúdo dos arquivos em memória (nada é gravado aqui). */
export async function buildExport(
  blocks: InputBlock[],
  meta: Omit<ExportIndex, "blocks">,
): Promise<{ index: ExportIndex; files: Record<string, string> }> {
  const files: Record<string, string> = {};
  const entries: ExportIndex["blocks"] = [];
  for (const [i, b] of blocks.entries()) {
    const file = fileName(b, i);
    files[file] = b.tsv + "\n";
    entries.push({
      file,
      sheet: b.sheet,
      paste: b.paste,
      columns: b.headers,
      sha256: await digestOfText(files[file]),
    });
  }
  return { index: { ...meta, blocks: entries }, files };
}
const digestOfText = (text: string) => digestOf({ text });

/**
 * Revalida, antes da carga manual, que os arquivos em disco são os gerados para ESTA estrutura:
 * recalcula tudo a partir de uma captura nova e compara com o índice. Devolve o código da 1ª
 * divergência ou null.
 */
export async function verifyExport(
  index: ExportIndex,
  files: Record<string, string>,
  fresh: SandboxExportInput,
): Promise<string | null> {
  const blocks = sandboxInputBlocks(fresh);
  if (index.evidence !== "sandbox-n2") return "not_sandbox_export";
  if (coverageOf(fresh.observed) !== index.coverage) return "coverage_changed";
  if ((await structureDigest(fresh.observed)) !== index.structureDigest)
    return "structure_changed";
  if ((await structureDigest(fresh.baseline)) !== index.baselineDigest)
    return "baseline_changed";
  const expected = await buildExport(blocks, index);
  if (JSON.stringify(expected.index) !== JSON.stringify(index))
    return "index_mismatch";
  for (const [name, text] of Object.entries(expected.files))
    if (files[name] !== text) return "file_mismatch";
  return Object.keys(files).length === blocks.length ? null : "extra_file";
}
