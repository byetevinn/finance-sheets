import { consumeGrant, peekGrant, type ResetGrant } from "./lab-authorization";
import { compareStructure } from "./lab-compare";
import { LabTargetError } from "./lab-environment";
import type { StructureManifest } from "./lab-manifest";
import type { Cell, ResetStep } from "./lab-reset-plan";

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
      "preflight_failed" | "step_failed" | "postflight_drift",
    public readonly completed: number,
    public readonly total: number,
    public readonly detail: string[] = [],
  ) {
    super(`Lab reset failed: ${code} (${completed}/${total})`);
    this.name = "ResetFailure";
  }
  /** Estado parcial é possível só em `step_failed`; reexecutar com nova concessão recupera. */
  get partial(): boolean {
    return this.code === "step_failed" && this.completed > 0;
  }
}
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
  // 2) Preflight: leitura de metadados; qualquer divergência impede toda escrita.
  const before = await writer.readStructure();
  const report = compareStructure(manifest, before);
  const restoring = steps.some((s: ResetStep) => s.action === "formula");
  // Restaurar fórmulas é justamente corrigir drift de fórmulas; qualquer outro drift bloqueia.
  const errors = report.drifts.filter(
    (d) => d.severity === "error" && !(restoring && d.aspect === "formulas"),
  );
  const sandbox = grant.targetKind === "sandbox";
  const verified = report.notVerified.every((n) => !n.operational);
  if (errors.length || (sandbox && !(report.independent && verified)))
    throw new ResetFailure("preflight_failed", 0, steps.length, [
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
  } catch {
    throw new ResetFailure("step_failed", done, steps.length);
  }
  // 4) Pós-verificação: a estrutura não pode ter mudado (fórmulas/cabeçalhos preservados).
  const after = await writer.readStructure();
  const restored = new Set(
    steps
      .filter((s) => s.action === "formula")
      .map((s) => `${s.sheet}!${/!([A-Z]+)/.exec(s.range)?.[1]}`),
  );
  // Restauração: só as colunas restauradas precisam estar corretas; demais seguem o preflight.
  const drift = restoring
    ? compareStructure(manifest, after).drifts.filter(
        (d) =>
          d.aspect === "formulas" && restored.has(`${d.sheet}!${d.column}`),
      )
    : stable(before) === stable(after)
      ? []
      : [{ aspect: "structure", code: "changed" }];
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
