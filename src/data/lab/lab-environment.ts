/**
 * Separação inequívoca mock/sandbox/produção do laboratório (#162). Produção é sempre recusada:
 * agentes e a CI nunca apontam o laboratório para dados reais. Resolver um alvo NÃO autoriza
 * escrita: a escrita exige uma concessão (lab-authorization.ts) confirmada por um operador,
 * vinculada ao ID e ao plano. Negar por padrão.
 */
export type LabTargetKind = "mock" | "sandbox";
export type LabTarget = Readonly<{
  kind: LabTargetKind;
  /** Rótulo visual obrigatório em qualquer saída do laboratório. */
  label: string;
  /** `mock:local` no mock; ID da sandbox confirmada nos demais casos. */
  spreadsheetId: string;
}>;
export type LabConfig = {
  LAB_TARGET?: string;
  LAB_SPREADSHEET_ID?: string;
  /** Deve ser exatamente `sandbox:<id>` para confirmar o destino. */
  LAB_SANDBOX_CONFIRM?: string;
  /** Intenção de escrita `write:<id>`; sozinha NÃO autoriza (exige confirmação do operador). */
  LAB_WRITE_AUTH?: string;
  /** IDs conhecidos de produção que nunca podem ser alvo (fornecidos pelo operador; `""` = nenhum conhecido, declarado). */
  LAB_FORBIDDEN_IDS?: string;
  /** Allowlist de sandboxes sintéticas, mantida pelo operador (lista separada por vírgulas). */
  LAB_SANDBOX_ALLOWLIST?: string;
};

export class LabTargetError extends Error {
  constructor(public readonly code: string) {
    super(`Lab target refused: ${code}`);
    this.name = "LabTargetError";
  }
}

export const MOCK_ID = "mock:local";
// Registro de alvos emitidos por este módulo: um objeto literal forjado nunca consta aqui.
const resolved = new WeakSet<object>();
export const isResolvedTarget = (target: unknown): target is LabTarget =>
  typeof target === "object" && target !== null && resolved.has(target);
const issue = (target: LabTarget): LabTarget => {
  const frozen = Object.freeze({ ...target });
  resolved.add(frozen);
  return frozen;
};
const splitIds = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function resolveLabTarget(config: LabConfig = {}): LabTarget {
  const kind = config.LAB_TARGET || "mock";
  const id = config.LAB_SPREADSHEET_ID || null;
  if (kind === "production") throw new LabTargetError("production_forbidden");
  if (kind === "mock") {
    if (id) throw new LabTargetError("mock_with_destination");
    return issue({
      kind: "mock",
      label: "MOCK (local, sem Google)",
      spreadsheetId: MOCK_ID,
    });
  }
  if (kind !== "sandbox") throw new LabTargetError("unknown_target");
  if (!id) throw new LabTargetError("sandbox_without_destination");
  if (id === MOCK_ID) throw new LabTargetError("reserved_id");
  // IDs que nunca são alvo: lista do operador e ID de produção do ambiente, se definido. Falha
  // fechada: sem nenhuma das duas fontes (nem a lista vazia declarada) não há como excluir a produção.
  const envId = splitIds(globalThis.process?.env?.VITE_SPREADSHEET_ID);
  if (config.LAB_FORBIDDEN_IDS === undefined && envId.length === 0)
    throw new LabTargetError("forbidden_list_required");
  const forbidden = [...splitIds(config.LAB_FORBIDDEN_IDS), ...envId];
  if (forbidden.includes(id))
    throw new LabTargetError("destination_is_forbidden");
  if (config.LAB_SANDBOX_CONFIRM !== `sandbox:${id}`)
    throw new LabTargetError("destination_not_confirmed");
  return issue({
    kind: "sandbox",
    label: "SANDBOX SINTÉTICA (somente dados fictícios)",
    spreadsheetId: id,
  });
}
export { splitIds };
