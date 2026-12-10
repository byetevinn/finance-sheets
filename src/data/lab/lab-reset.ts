import { consumeGrant, peekGrant, type ResetGrant } from "./lab-authorization";
import { compareStructure } from "./lab-compare";
import { LabTargetError } from "./lab-environment";
import type { StructureManifest } from "./lab-manifest";
import type { Cell, ResetStep } from "./lab-reset-plan";
import { validateResetPlan } from "./lab-reset-validate";

/**
 * Executor do reset (#162/F2/F3). Sequência: concessão válida -> writer vinculado ao MESMO ID ->
 * preflight estrutural (somente leitura) -> passos -> pós-verificação. Cada chamada ao writer
 * repete o ID aprovado e o writer recusa qualquer ID diferente do seu. Falha parcial é
 * identificada; a recuperação é reexecutar com nova concessão (o plano é idempotente).
 */
export interface SheetWriter {
  readonly kind: "mock" | "sandbox";
  /** ID ao qual o writer está vinculado (sandbox confirmada ou `mock:local`). */
  readonly spreadsheetId: string;
  /** Leitura somente de metadados sanitizados (cabeçalhos, fórmulas, validações, formatos). */
  readStructure(): Promise<StructureManifest>;
  clear(spreadsheetId: string, range: string): Promise<void>;
  write(
    spreadsheetId: string,
    range: string,
    values: readonly (readonly Cell[])[],
  ): Promise<void>;
  writeFormulas(
    spreadsheetId: string,
    range: string,
    formulas: readonly (readonly string[])[],
  ): Promise<void>;
}

export class ResetFailure extends Error {
  constructor(
    public readonly code:
      | "preflight_failed"
      | "step_failed"
      | "postflight_drift"
      /** Escritas feitas, mas a verificação posterior falhou (leitura/análise): estado NÃO confirmado. */
      | "postflight_unverified",
    public readonly completed: number,
    public readonly total: number,
    public readonly detail: string[] = [],
  ) {
    super(`Lab reset failed: ${code} (${completed}/${total})`);
    this.name = "ResetFailure";
  }
  /**
   * Estado parcial possível: qualquer falha após o início das escritas (inclusive no 1º passo,
   * que pode ter sido aplicado antes do erro) ou pós-verificação. Reexecutar com nova concessão recupera.
   */
  get partial(): boolean {
    return this.code !== "preflight_failed";
  }
  /** `unchanged` (nada escrito), `partial` (parcial/drift) ou `unconfirmed` (sem verificação). */
  get state(): "unchanged" | "partial" | "unconfirmed" {
    return this.code === "preflight_failed"
      ? "unchanged"
      : this.code === "postflight_unverified"
        ? "unconfirmed"
        : "partial";
  }
  /** Concessões são de uso único: após escrita possível, recuperar exige nova concessão. */
  get recovery(): "none" | "new_grant_required" {
    return this.partial ? "new_grant_required" : "none";
  }
}
/** Somente o código técnico da causa (nunca mensagem/valores): evita vazar dados privados. */
const safeCode = (error: unknown, fallback: string): string => {
  const cause = (error as { code?: unknown } | null)?.code;
  return typeof cause === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(cause)
    ? cause
    : fallback;
};
export type ResetResult = {
  spreadsheetId: string;
  label: string;
  steps: number;
  cells: number;
  /** `partial` = manifesto esperado incompleto (permitido apenas no mock). */
  coverage: "complete" | "partial";
};

const stable = (manifest: StructureManifest) =>
  JSON.stringify({ ...manifest, provenance: null });

export async function executeReset(
  grant: ResetGrant,
  writer: SheetWriter,
): Promise<ResetResult> {
  // 1) Rejeições sem nenhuma chamada ao writer.
  peekGrant(grant);
  if (
    !writer ||
    writer.spreadsheetId !== grant.spreadsheetId ||
    writer.kind !== grant.targetKind
  )
    throw new LabTargetError("writer_mismatch");
  const { manifest } = consumeGrant(grant);
  const id = grant.spreadsheetId;
  const steps = grant.steps;
  // 2) Preflight: leitura de metadados; qualquer divergência ou falha impede toda escrita.
  const fail = (detail: string[]) =>
    new ResetFailure("preflight_failed", 0, steps.length, detail);
  let before: StructureManifest;
  let report: ReturnType<typeof compareStructure>;
  let planError: string | null;
  try {
    before = await writer.readStructure();
  } catch (error) {
    throw fail([safeCode(error, "read_failed")]);
  }
  try {
    report = compareStructure(manifest, before);
    // Revalida TODAS as operações contra a estrutura observada antes da 1ª mutação.
    planError = validateResetPlan(steps, manifest, before);
  } catch {
    throw fail(["analysis_failed"]);
  }
  const restoring = steps.some((s: ResetStep) => s.action === "formula");
  const restored = new Set(
    steps
      .filter((s) => s.action === "formula")
      .map((s) => `${s.sheet}!${/!([A-Z]+)/.exec(s.range)?.[1]}`),
  );
  // Restaurar fórmulas é corrigir justamente o drift das colunas do plano; todo o resto bloqueia.
  const errors = report.drifts.filter(
    (d) =>
      d.severity === "error" &&
      !(
        restoring &&
        d.aspect === "formulas" &&
        (d.code === "rule_missing" || d.code === "rule_changed") &&
        restored.has(`${d.sheet}!${d.column}`)
      ),
  );
  const sandbox = grant.targetKind === "sandbox";
  const verified = report.notVerified.every((n) => !n.operational);
  if (
    errors.length ||
    planError ||
    (sandbox && !(report.independent && verified))
  )
    throw fail([
      ...(planError ? [`plan:${planError}`] : []),
      ...errors.map((d) => `${d.sheet ?? "*"}:${d.aspect}:${d.code}`),
      ...(sandbox
        ? report.notVerified
            .filter((n) => n.operational)
            .map((n) => `${n.sheet ?? "*"}:${n.aspect}:not_verified`)
        : []),
      ...(sandbox && !report.independent
        ? ["*:provenance:not_independent"]
        : []),
    ]);
  // 3) Passos; falha identifica quantos já foram aplicados.
  let done = 0;
  let cells = 0;
  try {
    for (const step of steps) {
      if (step.action === "clear") await writer.clear(id, step.range);
      else if (step.action === "write") {
        await writer.write(id, step.range, step.values);
        cells += step.values.reduce((n, row) => n + row.length, 0);
      } else await writer.writeFormulas(id, step.range, step.values);
      done++;
    }
  } catch (error) {
    throw new ResetFailure("step_failed", done, steps.length, [
      safeCode(error, "write_error"),
    ]);
  }
  // 4) Pós-verificação (leitura, análise e comparação): qualquer falha é estado não confirmado.
  let drift: unknown[];
  try {
    const after = await writer.readStructure();
    if (!after || !Array.isArray(after.sheets))
      throw new Error("bad_structure");
    drift = restoring
      ? compareStructure(manifest, after).drifts.filter(
          (d) => d.severity === "error",
        )
      : stable(before) === stable(after)
        ? []
        : [{ aspect: "structure", code: "changed" }];
  } catch (error) {
    throw new ResetFailure("postflight_unverified", done, steps.length, [
      safeCode(error, "verify_failed"),
    ]);
  }
  if (drift.length)
    throw new ResetFailure("postflight_drift", done, steps.length);
  return {
    spreadsheetId: id,
    label: grant.label,
    steps: steps.length,
    cells,
    coverage: verified ? "complete" : "partial",
  };
}
