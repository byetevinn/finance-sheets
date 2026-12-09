import {
  buildStructureManifest,
  type StructureManifest,
} from "./lab-structure";

/**
 * Separação inequívoca mock/sandbox/produção do laboratório (#162). Produção é sempre recusada:
 * agentes e a CI nunca apontam o laboratório para dados reais. Sandbox exige destino e
 * autorização de escrita explícitos e vinculados ao mesmo ID; sem eles, o alvo é somente leitura.
 */
export type LabTargetKind = "mock" | "sandbox";
export type LabTarget = {
  kind: LabTargetKind;
  /** Rótulo visual obrigatório em qualquer saída do laboratório. */
  label: string;
  spreadsheetId: string | null;
  canWrite: boolean;
};
export type LabConfig = {
  LAB_TARGET?: string;
  LAB_SPREADSHEET_ID?: string;
  /** Deve ser exatamente `sandbox:<id>` para confirmar o destino. */
  LAB_SANDBOX_CONFIRM?: string;
  /** Deve ser exatamente `write:<id>` para autorizar escrita nesse destino. */
  LAB_WRITE_AUTH?: string;
  /** IDs conhecidos de produção que nunca podem ser alvo (fornecidos pelo operador). */
  LAB_FORBIDDEN_IDS?: string;
};

export class LabTargetError extends Error {
  constructor(public readonly code: string) {
    super(`Lab target refused: ${code}`);
    this.name = "LabTargetError";
  }
}

export function resolveLabTarget(config: LabConfig = {}): LabTarget {
  const kind = config.LAB_TARGET || "mock";
  const id = config.LAB_SPREADSHEET_ID || null;
  if (kind === "production") throw new LabTargetError("production_forbidden");
  if (kind === "mock") {
    if (id) throw new LabTargetError("mock_with_destination");
    return {
      kind: "mock",
      label: "MOCK (local, sem Google)",
      spreadsheetId: null,
      canWrite: false,
    };
  }
  if (kind !== "sandbox") throw new LabTargetError("unknown_target");
  if (!id) throw new LabTargetError("sandbox_without_destination");
  const forbidden = (config.LAB_FORBIDDEN_IDS ?? "").split(",").filter(Boolean);
  if (forbidden.includes(id))
    throw new LabTargetError("destination_is_forbidden");
  if (config.LAB_SANDBOX_CONFIRM !== `sandbox:${id}`)
    throw new LabTargetError("destination_not_confirmed");
  return {
    kind: "sandbox",
    label: "SANDBOX SINTÉTICA (somente dados fictícios)",
    spreadsheetId: id,
    canWrite: config.LAB_WRITE_AUTH === `write:${id}`,
  };
}

export type ResetStep =
  | { action: "clear"; sheet: string; range: string }
  | { action: "write"; sheet: string; range: string; values: unknown[][] };
export type SheetWriter = {
  clear(range: string): Promise<void>;
  write(range: string, values: unknown[][]): Promise<void>;
};

const quote = (sheet: string) => `'${sheet.replaceAll("'", "''")}'`;

/** Plano determinístico e idempotente: limpa dados (linha 2+) e regrava cabeçalhos; opcionalmente semeia. */
export function buildResetPlan(
  manifest: StructureManifest = buildStructureManifest(),
  seed: Record<string, unknown[][]> = {},
): ResetStep[] {
  const steps: ResetStep[] = [];
  for (const sheet of manifest.sheets) {
    if (!sheet.operational || !sheet.headers || !sheet.end) continue;
    const name = quote(sheet.name);
    steps.push({
      action: "clear",
      sheet: sheet.name,
      range: `${name}!A2:${sheet.end}`,
    });
    steps.push({
      action: "write",
      sheet: sheet.name,
      range: `${name}!A1:${sheet.end}1`,
      values: [[...sheet.headers]],
    });
    const rows = (seed[sheet.name] ?? []).slice(1);
    if (rows.length)
      steps.push({
        action: "write",
        sheet: sheet.name,
        range: `${name}!A2:${sheet.end}${rows.length + 1}`,
        values: rows,
      });
  }
  return steps;
}

/** Executa o plano somente em sandbox com escrita autorizada; o writer é injetado (nunca Google aqui). */
export async function executeResetPlan(
  steps: readonly ResetStep[],
  target: LabTarget,
  writer: SheetWriter,
): Promise<number> {
  if (target.kind !== "sandbox")
    throw new LabTargetError("reset_requires_sandbox");
  if (!target.canWrite) throw new LabTargetError("write_not_authorized");
  for (const step of steps)
    if (step.action === "clear") await writer.clear(step.range);
    else await writer.write(step.range, step.values);
  return steps.length;
}
