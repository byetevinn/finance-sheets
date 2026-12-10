import type { SheetKey } from "../../domain/availability";
import { eventsContracts } from "./contract-events";
import { receivablesContracts } from "./contract-receivables";
import type { EntityContract, FieldSpec } from "./contract-types";

export type { EntityContract, FieldSpec, FieldType } from "./contract-types";

/** As 14 abas operacionais, na ordem de leitura do adaptador. */
export const entityContracts: readonly EntityContract[] = [
  ...receivablesContracts,
  ...eventsContracts,
];

export function contractFor(key: SheetKey): EntityContract {
  const found = entityContracts.find((entity) => entity.key === key);
  if (!found) throw new Error(`Unknown entity contract: ${key}`);
  return found;
}

export type ReferenceLink = {
  from: SheetKey;
  field: string;
  to: SheetKey;
  required: boolean;
  /** Valor vem das linhas brutas (campo `raw`), não do registro mapeado. */
  raw: boolean;
  column: number;
};

/** Referências declaradas no contrato; fonte única dos validadores integral e parcial. */
export const referenceLinks: readonly ReferenceLink[] = entityContracts.flatMap(
  (entity) =>
    entity.fields.flatMap((spec: FieldSpec) =>
      spec.ref
        ? [
            {
              from: entity.key,
              field: spec.property,
              to: spec.ref.to,
              required: spec.ref.required === true,
              raw: spec.type === "raw",
              column: spec.column,
            },
          ]
        : [],
    ),
);
