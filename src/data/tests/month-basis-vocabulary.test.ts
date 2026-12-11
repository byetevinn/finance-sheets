import { describe, expect, it } from "vitest";
import {
  assembleSnapshot,
  type SheetReadResult,
} from "../sheets/assemble-snapshot";
import { sheetSchemas } from "../sheets/schema";
import { validateSnapshot } from "../sheets/validation";
import { moduleAvailable } from "../../domain/availability";
import { buildPayables } from "../../features/payables/lib/payables-model";
import { buildReceivables } from "../../features/receivables/lib/receivables-model";
import { affectedSheets } from "../../domain/availability";

const MARCH_1 = 45352; // 2024-03-01 (serial UNFORMATTED_VALUE)
const JANUARY_1 = 45292; // 2024-01-01

function build(rows: Record<string, unknown[][]>) {
  const items: SheetReadResult[] = sheetSchemas.map((s) => ({
    key: s.key,
    sheet: s.name,
    ok: true,
    rows: [[...s.headers], ...(rows[s.key] ?? [])],
  }));
  return assembleSnapshot(items);
}
function cells(values: Record<number, unknown>) {
  const row: unknown[] = [];
  for (const [index, value] of Object.entries(values))
    row[Number(index)] = value;
  return row;
}
const people = [cells({ 0: "PES-1" })];
const debts = [cells({ 0: "DIV-1", 2: "PES-1", 7: 10, 10: 10 })];
const payables = [cells({ 0: "CTA-1", 1: "PES-1", 8: 100, 9: 0, 10: 30 })];
const payment = (basis: string | null, date: number | null = null) =>
  cells({
    0: "PAG-1",
    1: "CTA-1",
    2: "PES-1",
    4: date ?? "",
    5: 30,
    9: JANUARY_1,
    10: basis ?? "",
  });
const receipt = (basis: string | null) =>
  cells({
    0: "REC-1",
    1: "DIV-1",
    3: "PES-1",
    5: 2,
    11: JANUARY_1,
    12: basis ?? "",
  });

describe("vocabulário de base do mês por entidade (#159) — caminho parcial", () => {
  it("aceita 'Competência da conta' em Pagamentos sem data real e sem indisponibilizar módulos", () => {
    const s = build({
      people,
      payables,
      payments: [payment("Competência da conta")],
    });
    expect(affectedSheets(s.availability)).toEqual([]);
    expect(s.availability?.diagnostics).toEqual([]);
    expect(moduleAvailable(s, "payables")).toBe(true);
    expect(s.payments[0]).toMatchObject({
      date: null,
      referenceMonth: "2024-01",
      amountCents: 3000,
      monthBasis: "Competência da conta",
    });
  });

  it.each(["Data real", "Sem referência", null])(
    "mantém Pagamentos com %s e nulo aceitos",
    (basis) => {
      const s = build({
        people,
        payables,
        payments: [payment(basis, MARCH_1)],
      });
      expect(affectedSheets(s.availability)).toEqual([]);
    },
  );

  it("mantém data real (março) e competência (janeiro) distintas, sem fabricar data", () => {
    const withDate = build({
      people,
      payables,
      payments: [payment("Competência da conta", MARCH_1)],
    });
    expect(withDate.payments[0]).toMatchObject({
      date: "2024-03-01",
      referenceMonth: "2024-01",
    });
    const rows = buildPayables(withDate, "2024-06-01");
    expect(rows.rows[0].payments).toHaveLength(1);
    const withoutDate = build({
      people,
      payables,
      payments: [payment("Competência da conta")],
    });
    expect(withoutDate.payments[0].date).toBeNull();
    expect(buildPayables(withoutDate, "2024-06-01").totals.paidCents).toBe(
      3000,
    );
  });

  it("mantém Recebimentos com Competência da parcela e rejeita a base de Pagamentos nele", () => {
    const ok = build({
      people,
      debts,
      receipts: [receipt("Competência da parcela")],
    });
    expect(affectedSheets(ok.availability)).toEqual([]);
    const bad = build({
      people,
      debts,
      receipts: [receipt("Competência da conta")],
    });
    expect(affectedSheets(bad.availability)).toContain("receipts");
  });

  it("rejeita 'Competência da parcela' em Pagamentos e valores desconhecidos, bloqueando só o pertinente", () => {
    for (const basis of ["Competência da parcela", "Valor inventado"]) {
      const s = build({
        people,
        debts,
        payables,
        payments: [payment(basis)],
        receipts: [receipt("Data real")],
      });
      expect(affectedSheets(s.availability)).toContain("payments");
      expect(affectedSheets(s.availability)).not.toContain("receipts");
      expect(moduleAvailable(s, "receivables")).toBe(true);
      expect(buildReceivables(s).rows).toHaveLength(1);
    }
  });

  it("pagamentos e recebimentos válidos coexistem sem compensação", () => {
    const s = build({
      people,
      debts,
      payables,
      payments: [payment("Competência da conta")],
      receipts: [receipt("Competência da parcela")],
    });
    expect(affectedSheets(s.availability)).toEqual([]);
    expect(s.receipts[0].amountCents).toBe(200);
    expect(s.payments[0].amountCents).toBe(3000);
  });
});

describe("vocabulário de base do mês por entidade (#159) — validador integral", () => {
  const clone = () =>
    structuredClone(
      build({
        people,
        debts,
        payables,
        payments: [payment("Data real")],
        receipts: [receipt("Data real")],
      }),
    );
  it("aceita Competência da conta em Pagamentos e Competência da parcela em Recebimentos", () => {
    const s = clone();
    s.payments[0].monthBasis = "Competência da conta";
    s.receipts[0].monthBasis = "Competência da parcela";
    expect(() => validateSnapshot(s)).not.toThrow();
  });
  it("rejeita o vocabulário trocado entre entidades e valores desconhecidos", () => {
    const a = clone();
    a.payments[0].monthBasis = "Competência da parcela";
    expect(() => validateSnapshot(a)).toThrow("Invalid month basis");
    const b = clone();
    b.receipts[0].monthBasis = "Competência da conta";
    expect(() => validateSnapshot(b)).toThrow("Invalid month basis");
    const c = clone();
    c.payments[0].monthBasis = "Valor inventado";
    expect(() => validateSnapshot(c)).toThrow("Invalid month basis");
  });
  it("aceita nulo e Sem referência", () => {
    const s = clone();
    s.payments[0].monthBasis = null;
    s.receipts[0].monthBasis = "Sem referência";
    expect(() => validateSnapshot(s)).not.toThrow();
  });
});
