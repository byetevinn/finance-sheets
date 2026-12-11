import { describe, expect, it } from "vitest";
import {
  assembleSnapshot,
  type SheetReadResult,
} from "../sheets/assemble-snapshot";
import { sheetSchemas } from "../sheets/schema";
import { affectedSheets, moduleAvailable } from "../../domain/availability";
import { buildDashboard } from "../../features/dashboard/lib/dashboard-model";
import { buildReceivables } from "../../features/receivables/lib/receivables-model";
import { buildDebtSummary } from "../../features/receivables/copy/debt-summary-model";
import { buildPayables } from "../../features/payables/lib/payables-model";

function inputs(): SheetReadResult[] {
  return sheetSchemas.map((s) => ({
    key: s.key,
    sheet: s.name,
    ok: true,
    rows: [[...s.headers]],
  }));
}
function fail(items: SheetReadResult[], key: string) {
  const index = items.findIndex((x) => x.key === key);
  const entry = items[index];
  items[index] = {
    key,
    sheet: entry.sheet,
    ok: false,
    diagnostic: { sheet: "privado", field: "privado", category: "privado" },
  };
}

describe("montagem parcial", () => {
  it("preserva origem agregada de evento sem impor FK exclusiva de despesa", () => {
    const items = inputs();
    const people = items.find((x) => x.key === "people")!;
    const debts = items.find((x) => x.key === "debts")!;
    if (people.ok) people.rows.push(["PES-sintetica"]);
    if (debts.ok)
      debts.rows.push(["DIV-sintetica", "EVE-agregado", "PES-sintetica"]);
    const result = assembleSnapshot(items);
    expect(result.availability?.unavailable).toEqual([]);
    expect(result.debts).toHaveLength(1);
  });
  it("preserva categoria conhecida do transporte sem aceitar campo privado", () => {
    const items = inputs();
    const index = items.findIndex((x) => x.key === "history");
    items[index] = {
      key: "history",
      sheet: "Histórico",
      ok: false,
      diagnostic: {
        sheet: "segredo",
        field: "segredo",
        category: "grid_limit_exceeded",
      },
    };
    const result = assembleSnapshot(items);
    expect(result.availability?.diagnostics[0]).toMatchObject({
      sheet: "Histórico",
      field: null,
      category: "grid_limit_exceeded",
    });
    expect(JSON.stringify(result.availability)).not.toContain("segredo");
  });
  it("não considera completa uma tabela ausente e protege totais e cópia quando grupos faltam", () => {
    const items = inputs().filter((x) => x.key !== "debtGroups");
    const result = assembleSnapshot(items);
    expect(result.availability?.unavailable).toContain("debtGroups");
    expect(() => buildDashboard(result)).toThrow("unavailable");
    expect(() =>
      buildDebtSummary(result, "p", { kind: "all" }, "2026-01-01"),
    ).toThrow("unavailable");
    expect(moduleAvailable(result, "payables")).toBe(true);
  });
  it("isola histórico, bloqueia receber e mantém dashboard e pagar", () => {
    const items = inputs();
    fail(items, "history");
    const snapshot = assembleSnapshot(items);
    expect(moduleAvailable(snapshot, "receivables")).toBe(false);
    expect(moduleAvailable(snapshot, "dashboard")).toBe(true);
    expect(() => buildReceivables(snapshot)).toThrow("unavailable");
    expect(buildDashboard(snapshot).totals.netCents).toBe(0);
    expect(buildPayables(snapshot, "2026-01-01").rows).toEqual([]);
    expect(JSON.stringify(snapshot.availability)).not.toContain("privado");
  });
  it("bloqueia cálculos dependentes em falhas múltiplas e recupera em nova leitura", () => {
    const items = inputs();
    fail(items, "debts");
    fail(items, "expenses");
    const snapshot = assembleSnapshot(items);
    expect(snapshot.availability?.unavailable).toEqual(["debts", "expenses"]);
    expect(() => buildDashboard(snapshot)).toThrow("unavailable");
    expect(() => buildReceivables(snapshot)).toThrow("unavailable");
    expect(() =>
      buildDebtSummary(
        snapshot,
        "pessoa-ficticia",
        { kind: "all" },
        "2026-01-01",
      ),
    ).toThrow("unavailable");
    expect(moduleAvailable(snapshot, "payables")).toBe(true);
    expect(assembleSnapshot(inputs()).availability?.unavailable).toEqual([]);
  });
  it("propaga destino ausente sem classificá-lo como referência inválida", () => {
    const items = inputs();
    const debts = items.find((item) => item.key === "debts")!;
    if (debts.ok) debts.rows.push(["debito-ficticio", "", "pessoa-ficticia"]);
    fail(items, "people");
    const result = assembleSnapshot(items);
    expect(result.availability?.diagnostics).toContainEqual(
      expect.objectContaining({
        sheet: "Dívidas",
        field: "personId",
        category: "dependency_unavailable",
        severity: "error",
        scope: "relation",
        locations: [{ row: 2, column: 3 }],
      }),
    );
    expect(result.debts).toEqual([]);
    expect(result.availability?.incomplete).toContain("debts");
    expect(JSON.stringify(result.availability)).not.toContain(
      "pessoa-ficticia",
    );
  });
  it("isola despesas centrais e preserva pagar e receber independentes", () => {
    const items = inputs();
    fail(items, "expenses");
    const result = assembleSnapshot(items);
    expect(moduleAvailable(result, "events")).toBe(false);
    expect(moduleAvailable(result, "dashboard")).toBe(false);
    expect(moduleAvailable(result, "receivables")).toBe(true);
    expect(moduleAvailable(result, "payables")).toBe(true);
    expect(() => buildDashboard(result)).toThrow("unavailable");
    expect(buildPayables(result, "2026-01-01").totals.balanceCents).toBe(0);
  });
  it("isola erro de fórmula e duplicidade sem revelar dados", () => {
    for (const badRows of [[["privado"], ["privado"]], [["#REF!"]]]) {
      const items = inputs();
      const item = items.find((x) => x.key === "history")!;
      if (item.ok) item.rows.push(...badRows);
      const snapshot = assembleSnapshot(items);
      expect(affectedSheets(snapshot.availability)).toContain("history");
      expect(JSON.stringify(snapshot.availability)).not.toContain("privado");
    }
  });
  it("isola referência cruzada inválida e rejeita versão global desconhecida", () => {
    const broken = inputs();
    const debt = broken.find((x) => x.key === "debts")!;
    if (debt.ok) debt.rows.push(["id-ficticio", "", "pessoa-ausente"]);
    const snapshot = assembleSnapshot(broken);
    expect(snapshot.availability?.diagnostics).toContainEqual(
      expect.objectContaining({
        sheet: "Dívidas",
        field: "personId",
        category: "invalid_reference",
        scope: "relation",
      }),
    );
    expect(moduleAvailable(snapshot, "payables")).toBe(true);
    const future = inputs();
    const people = future.find((x) => x.key === "people")!;
    if (people.ok) people.rows[0].push("Finance Sheets schema v2");
    expect(() => assembleSnapshot(future)).toThrow("unsupported_version");
  });
});
