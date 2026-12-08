import { describe, expect, it } from "vitest";
import {
  assembleSnapshot,
  type SheetReadResult,
} from "../sheets/assemble-snapshot";
import { sheetSchemas } from "../sheets/schema";
import { moduleAvailable } from "../../domain/availability";
import { buildDashboard } from "../../features/dashboard/lib/dashboard-model";
import { buildReceivables } from "../../features/receivables/lib/receivables-model";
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
    expect(moduleAvailable(snapshot, "payables")).toBe(false);
    expect(assembleSnapshot(inputs()).availability?.unavailable).toEqual([]);
  });
  it("isola erro de fórmula e duplicidade sem revelar dados", () => {
    for (const badRows of [[["privado"], ["privado"]], [["#REF!"]]]) {
      const items = inputs();
      const item = items.find((x) => x.key === "history")!;
      if (item.ok) item.rows.push(...badRows);
      const snapshot = assembleSnapshot(items);
      expect(snapshot.availability?.unavailable).toContain("history");
      expect(JSON.stringify(snapshot.availability)).not.toContain("privado");
    }
  });
  it("não devolve snapshot com referência cruzada inválida ou versão global desconhecida", () => {
    const broken = inputs();
    const debt = broken.find((x) => x.key === "debts")!;
    if (debt.ok) debt.rows.push(["id-ficticio", "", "pessoa-ausente"]);
    expect(() => assembleSnapshot(broken)).toThrow("Invalid reference");
    const future = inputs();
    const people = future.find((x) => x.key === "people")!;
    if (people.ok) people.rows[0].push("Finance Sheets schema v2");
    expect(() => assembleSnapshot(future)).toThrow("unsupported_version");
  });
});
