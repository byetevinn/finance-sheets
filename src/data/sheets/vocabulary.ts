/**
 * Fonte única dos vocabulários enumerados da planilha, por entidade (#159).
 * Validação integral (`validation.ts`) e parcial (`partial-validation.ts`) DEVEM usar estas listas;
 * não duplicar literais nos validadores. Vazio/nulo é sempre aceito (campo automático).
 * Ver docs/data/schema-google-sheets.md (Recebimentos M, Pagamentos K, Acertos F/G).
 */
export const monthBasisVocabulary = {
  receipts: ["Data real", "Competência da parcela", "Sem referência"],
  payments: ["Data real", "Competência da conta", "Sem referência"],
} as const;

export type MonthBasisEntity = keyof typeof monthBasisVocabulary;

export const settlementKinds = ["Definido", "Transferência"] as const;
export const settlementStatuses = ["Ativo", "Cancelado"] as const;

export function isMonthBasisValid(
  entity: MonthBasisEntity,
  basis: string | null | undefined,
): boolean {
  return (
    !basis ||
    (monthBasisVocabulary[entity] as readonly string[]).includes(basis)
  );
}

/** Escopo do acordo: define se `obligationId` aponta para dívida ou grupo (Acordos N). */
export const agreementScopes = ["Dívida", "Grupo"] as const;
