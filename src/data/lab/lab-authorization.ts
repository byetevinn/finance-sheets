import {
  isResolvedTarget,
  LabTargetError,
  splitIds,
  type LabConfig,
  type LabTarget,
} from "./lab-environment";
import {
  coverageOf,
  isCompleteCoverage,
  type StructureManifest,
} from "./lab-manifest";
import { type ResetStep } from "./lab-reset-plan";
import { validateResetPlan } from "./lab-reset-validate";

/**
 * Concessão de reset (#162/F3). Deny-by-default: a escrita só ocorre com uma concessão emitida
 * por este módulo, vinculada a (alvo resolvido, ID, plano congelado, manifesto congelado) e
 * confirmada por um OPERADOR através de um canal injetado (no CLI, o TTY). Flags e strings de
 * configuração, sozinhas, nunca bastam; objetos forjados não constam do registro.
 */
export type OperatorChannel = { ask(prompt: string): Promise<string> };
export type ResetGrant = Readonly<{
  kind: "lab-reset-grant";
  targetKind: LabTarget["kind"];
  spreadsheetId: string;
  label: string;
  planDigest: string;
  steps: readonly ResetStep[];
}>;
type GrantRecord = { manifest: StructureManifest; used: boolean };
const grants = new WeakMap<object, GrantRecord>();

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

export async function digestOf(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type AuthorizeInput = {
  target: LabTarget;
  steps: readonly ResetStep[];
  manifest: StructureManifest;
  config?: LabConfig;
  operator?: OperatorChannel;
};

export async function authorizeReset(
  input: AuthorizeInput,
): Promise<ResetGrant> {
  const { target, config = {} } = input;
  if (!isResolvedTarget(target)) throw new LabTargetError("target_forged");
  // Cópias congeladas: nada que o chamador alterar depois afeta o que foi aprovado.
  const manifest = deepFreeze(structuredClone(input.manifest));
  const steps = deepFreeze(structuredClone([...input.steps]));
  const invalid = validateResetPlan(steps, manifest);
  if (invalid) throw new LabTargetError(invalid);
  const planDigest = await digestOf({ id: target.spreadsheetId, steps });
  if (target.kind === "sandbox") {
    const id = target.spreadsheetId;
    if (!splitIds(config.LAB_SANDBOX_ALLOWLIST).includes(id))
      throw new LabTargetError("destination_not_allowlisted");
    if (config.LAB_WRITE_AUTH !== `write:${id}`)
      throw new LabTargetError("write_not_authorized");
    // Reset real e destrutivo: o manifesto esperado precisa estar completo (nada presumido).
    if (!isCompleteCoverage(coverageOf(manifest)))
      throw new LabTargetError("manifest_incomplete");
    if (!input.operator) throw new LabTargetError("operator_required");
    const answer = await input.operator.ask(
      `${target.label}\nDestino: ${id}\nPlano: ${steps.length} passos, sha256 ${planDigest.slice(0, 12)}\n` +
        "Digite o ID do destino para autorizar o reset (somente colunas de entrada): ",
    );
    if (answer.trim() !== id)
      throw new LabTargetError("operator_not_confirmed");
  }
  const grant: ResetGrant = Object.freeze({
    kind: "lab-reset-grant",
    targetKind: target.kind,
    spreadsheetId: target.spreadsheetId,
    label: target.label,
    planDigest,
    steps,
  });
  grants.set(grant, { manifest, used: false });
  return grant;
}

/** Consome a concessão (uso único) e devolve o manifesto congelado aprovado. */
export function consumeGrant(grant: unknown): {
  grant: ResetGrant;
  manifest: StructureManifest;
} {
  const record =
    typeof grant === "object" && grant !== null ? grants.get(grant) : undefined;
  if (!record) throw new LabTargetError("grant_forged");
  if (record.used) throw new LabTargetError("grant_consumed");
  record.used = true;
  return { grant: grant as ResetGrant, manifest: record.manifest };
}
/** Verificação sem consumo, para rejeitar antes de qualquer chamada. */
export function peekGrant(grant: unknown): GrantRecord {
  const record =
    typeof grant === "object" && grant !== null ? grants.get(grant) : undefined;
  if (!record) throw new LabTargetError("grant_forged");
  if (record.used) throw new LabTargetError("grant_consumed");
  return record;
}
