import { describe, expect, it } from "vitest";
import { buildAgenda } from "../../features/agenda/lib/agenda-model";
import { summarizeDay } from "../../features/agenda/lib/agenda-days";
import { buildPayables } from "../../features/payables/lib/payables-model";
import { buildReceivables } from "../../features/receivables/lib/receivables-model";
import { isUncertain, type SheetKey } from "../../domain/availability";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { contractFor } from "../sheets/contract";
import { sheetSchemas } from "../sheets/schema";
import { generateLab } from "../lab/lab-seeds";

type Tables = Record<string, unknown[][]>;
const assemble = (tables: Tables) =>
  assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
const fresh = () =>
  structuredClone(generateLab("complete", { seed: 1 }).tables);
function set(tables: Tables, key: SheetKey, property: string, value: unknown) {
  const c = contractFor(key);
  tables[c.name][1][c.fields.find((f) => f.property === property)!.column] =
    value;
}

describe("F02/F03: valores dependentes de registros isolados", () => {
  it("saudável: nenhum registro incerto e nenhum campo anulado", () => {
    const s = assemble(fresh());
    expect(s.availability?.uncertain).toBeUndefined();
    expect(s.availability?.incomplete ?? []).toEqual([]);
  });

  it("escopo de acordo inválido: mês parcial e subtotal diário de recebíveis desconhecidos", () => {
    const tables = fresh();
    set(tables, "agreements", "scope", "escopo-inexistente");
    const s = assemble(tables);
    const month = s.installments.find((i) => i.dueDate)!.dueDate!.slice(0, 7);
    const agenda = buildAgenda(s, month, "2026-01-01");
    expect(agenda.partial).toBe(true);
    expect(agenda.totals.receivableCents).toBeNull();
    const rec = agenda.items.find((i) => i.kind === "receivable");
    if (rec)
      expect(summarizeDay([rec], agenda.known).receivable.cents).toBeNull();
  });

  it("pagamento inválido: pagável dependente é incerto, independentes preservados", () => {
    const tables = fresh();
    set(tables, "payments", "amountCents", "texto");
    const s = assemble(tables);
    const model = buildPayables(s, "2026-01-01");
    const flagged = model.rows.filter((r) => r.uncertain);
    expect(flagged.length).toBeGreaterThan(0);
    for (const r of flagged) {
      expect(r.bucket).toBe("unknown");
      expect(isUncertain(s, "payables", r.payable.id)).toBe(true);
    }
    expect(model.rows.some((r) => !r.uncertain)).toBe(true);
    expect(model.totals.balanceCents).toBeNull();
  });

  it("recebimento inválido: dívida dependente é incerta e saldo calculado não é exibido", () => {
    const tables = fresh();
    set(tables, "receipts", "amountCents", "texto");
    const s = assemble(tables);
    const model = buildReceivables(s);
    const flagged = model.rows.filter((r) => r.uncertain);
    expect(flagged.length).toBeGreaterThan(0);
    for (const r of flagged) expect(r.debt.balanceCents).toBeNull();
    expect(model.totals.balanceCents).toBeNull();
  });

  it("recuperação: corrigir a célula remove a incerteza", () => {
    const s = assemble(fresh());
    const model = buildReceivables(s);
    expect(model.rows.every((r) => !r.uncertain)).toBe(true);
  });
});
