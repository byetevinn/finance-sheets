import type { SheetKey } from "../../domain/availability";

/**
 * Contrato tipado por entidade das 14 abas operacionais (#161): fonte única de cabeçalhos,
 * colunas, tipos, obrigatoriedade, aliases comprovados, referências e vocabulários.
 * Consumido por resolução de cabeçalhos, mapeamento, validação integral e parcial.
 * Reutilizável pelo laboratório (#162), pelos testes de contrato (#164) e pela futura escrita.
 * Vocabulários distintos por entidade vivem em `vocabulary.ts` (#159); nunca compartilhar listas.
 */
export type FieldType =
  | "text"
  | "number"
  | "cents"
  | "date"
  | "timestamp"
  | "month"
  // Coluna exigida no cabeçalho, mas não copiada ao registro (só validada nas linhas brutas).
  | "raw";

export type FieldVocabulary = {
  readonly values: readonly string[];
  /** Rótulo estável usado nas mensagens da validação integral. */
  readonly label: string;
};

export type FieldSpec = {
  /** Propriedade do registro do snapshot (`id` na coluna 0). */
  readonly property: string;
  /** Posição (base 0) no cabeçalho canônico da aba. */
  readonly column: number;
  readonly type: FieldType;
  /** O cabeçalho pode faltar sem ocultar valor financeiro, relação ou sua interpretação. */
  readonly optional?: true;
  /** Rótulos alternativos comprovados, além do rótulo canônico. */
  readonly aliases?: readonly string[];
  /** Referência a outra entidade; `required` impede vazio. */
  readonly ref?: { readonly to: SheetKey; readonly required?: true };
  /** Valores permitidos; vazio é sempre aceito (coluna automática). */
  readonly vocabulary?: FieldVocabulary;
};

export type EntityContract = {
  readonly key: SheetKey;
  readonly name: string;
  /** Última coluna da aba (A1). */
  readonly end: string;
  readonly headers: readonly string[];
  readonly fields: readonly FieldSpec[];
};

type FieldOptions = Omit<FieldSpec, "property" | "column" | "type">;
export function field(
  property: string,
  column: number,
  type: FieldType,
  options: FieldOptions = {},
): FieldSpec {
  return { property, column, type, ...options };
}
export const idField = field("id", 0, "text");
export const optional = { optional: true } as const;
export const required = (to: SheetKey): FieldOptions => ({
  ref: { to, required: true },
});
export const optionalRef = (to: SheetKey): FieldOptions => ({ ref: { to } });
