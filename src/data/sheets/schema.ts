import { schemasA } from "./schema-a";
import { schemasB } from "./schema-b";

export const sheetSchemas = [...schemasA, ...schemasB] as const;
