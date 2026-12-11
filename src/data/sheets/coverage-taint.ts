import { indicatorClosure, type SheetKey } from "../../domain/availability";
import { contractFor, entityContracts, referenceLinks } from "./contract";
import type { TableRead } from "./read-table";
import type { ValidationTable } from "./record-validation";

/**
 * Confiança dos valores calculados (#165/F03). A planilha calcula colunas "(auto)" a partir de
 * outras abas; quando um registro é isolado, os valores calculados dos registros associados deixam
 * de ser comprovadamente confiáveis. A associação vem dos vínculos do contrato (fonte única):
 * - vínculo legível do registro isolado → só o pai referenciado (e, em cadeia, os pais que dele
 *   derivam) fica incerto;
 * - vínculo ilegível/ausente, linha sem forma ou aba derivada sem vínculo direto → fallback
 *   conservador: todos os registros da aba derivada ficam incertos.
 * Registros que referenciam um ID isolado já são excluídos em cascata (`record-validation.ts`).
 */
type Link = { from: SheetKey; to: SheetKey; column: number; required: boolean };

const links: Link[] = [
  ...referenceLinks.map((l) => ({
    from: l.from,
    to: l.to,
    column: l.column,
    required: l.required,
  })),
  // Acordo → dívida ou grupo, conforme o escopo (que pode ser o campo inválido): ambos.
  ...(["debts", "debtGroups"] as const).map((to) => ({
    from: "agreements" as SheetKey,
    to: to as SheetKey,
    column: contractFor("agreements").fields.find(
      (f) => f.property === "obligationId",
    )!.column,
    required: false,
  })),
].filter((l) => l.from !== l.to && indicatorClosure(l.to).includes(l.from));
const linksFrom = (key: SheetKey) => links.filter((l) => l.from === key);

/** Abas atingidas, por vínculo, a partir de `from` (sem incluí-la). */
function reach(from: SheetKey): Set<SheetKey> {
  const seen = new Set<SheetKey>();
  const queue = [from];
  while (queue.length)
    for (const l of linksFrom(queue.shift()!))
      if (!seen.has(l.to)) {
        seen.add(l.to);
        queue.push(l.to);
      }
  return seen;
}

const isBlank = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "");
const readable = (v: unknown): v is string =>
  typeof v === "string" && !isBlank(v) && !/^#[A-Z]/.test(v);

/** Propriedades calculadas pela planilha (cabeçalho "(auto)"), exceto ID e vínculos. */
export function calculatedProperties(key: SheetKey): string[] {
  const c = contractFor(key);
  return c.fields
    .filter(
      (f) =>
        f.property !== "id" &&
        f.type !== "raw" &&
        !f.ref &&
        /\(auto\)/i.test(c.headers[f.column] ?? ""),
    )
    .map((f) => f.property);
}

export type Taint = Partial<Record<SheetKey, readonly string[] | "all">>;

export function computeTaint(
  tables: ReadonlyMap<SheetKey, ValidationTable>,
  reads: ReadonlyMap<SheetKey, TableRead>,
): Taint {
  const ids = new Map<SheetKey, Set<string>>();
  const all = new Set<SheetKey>();
  const queue: [SheetKey, string][] = [];
  const markAll = (to: SheetKey) => {
    all.add(to);
    for (const r of reach(to)) all.add(r);
  };
  const addId = (to: SheetKey, id: string) => {
    const t = tables.get(to)!;
    const at = t.index.get(id);
    if (at === undefined || !t.alive[at]) return; // só registros existentes e válidos
    const set = ids.get(to) ?? new Set<string>();
    ids.set(to, set);
    if (!set.has(id)) {
      set.add(id);
      queue.push([to, id]);
    }
  };
  const follow = (l: Link, value: unknown) => {
    if (readable(value)) addId(l.to, value);
    else if (!isBlank(value) || l.required) markAll(l.to);
  };
  const affected: SheetKey[] = [];
  for (const [key, read] of reads) {
    const t = tables.get(key)!;
    const dead = t.records.flatMap((_, i) =>
      t.alive[i] ? [] : [t.recordRows[i]],
    );
    const rows = [...read.excludedRows, ...dead];
    if (!rows.length && !read.unreadable) continue;
    affected.push(key);
    for (const l of linksFrom(key)) {
      if (read.unreadable) markAll(l.to);
      for (const row of rows) follow(l, row[l.column]);
    }
  }
  while (queue.length) {
    const [key, id] = queue.shift()!;
    const t = tables.get(key)!;
    const i = t.index.get(id);
    if (i === undefined || !t.alive[i]) continue;
    for (const l of linksFrom(key)) follow(l, t.recordRows[i][l.column]);
  }
  // Fallback: aba derivada de uma aba afetada sem vínculo direto que comprove a associação.
  for (const y of affected)
    for (const c of entityContracts) {
      const x = c.key;
      if (x === y || !indicatorClosure(x).includes(y) || reach(y).has(x))
        continue;
      if (referenceLinks.some((l) => l.from === x && l.to === y)) continue;
      all.add(x);
    }
  const out: Taint = {};
  for (const [key, set] of ids) if (!all.has(key)) out[key] = [...set];
  for (const key of all) out[key] = "all";
  return out;
}

/** Torna desconhecidos os valores calculados dos registros incertos (nunca recalcula). */
export function applyTaint(
  records: Record<SheetKey, Record<string, unknown>[]>,
  taint: Taint,
): void {
  for (const [key, who] of Object.entries(taint) as [
    SheetKey,
    readonly string[] | "all",
  ][]) {
    const props = calculatedProperties(key);
    for (const record of records[key])
      if (who === "all" || who.includes(record.id as string))
        for (const p of props) record[p] = null;
  }
}
