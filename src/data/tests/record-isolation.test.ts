import { describe, expect, it } from "vitest";
import {
  affectedSheets,
  indicatorClosure,
  indicatorCoverage,
  moduleCoverage,
} from "../../domain/availability";
import { buildDashboard } from "../../features/dashboard/lib/dashboard-model";
import { buildAgenda } from "../../features/agenda/lib/agenda-model";
import { summarizeDay } from "../../features/agenda/lib/agenda-days";
import { buildAttention } from "../../features/dashboard/lib/attention";
import { buildReceivables } from "../../features/receivables/lib/receivables-model";
import { buildPayables } from "../../features/payables/lib/payables-model";
import { collectOpenItems } from "../../features/receivables/copy/open-items";
import { anonymizeSnapshot } from "../../shared/privacy/anonymize-snapshot";
import { redactSnapshotAmounts } from "../../shared/privacy/redact-amounts";
import { readTable } from "../sheets/read-table";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { contractFor, referenceLinks } from "../sheets/contract";
import { descriptiveFields } from "../sheets/descriptive-fields";
import { sheetSchemas } from "../sheets/schema";
import { generateLab } from "../lab/lab-seeds";
import type { SheetKey } from "../../domain/availability";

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
const fresh = (seed = 1) =>
  structuredClone(generateLab("complete", { seed }).tables);
const nameOf = (key: SheetKey) => contractFor(key).name;
function set(
  tables: Tables,
  key: SheetKey,
  property: string,
  value: unknown,
  rowIndex = 1,
) {
  const spec = contractFor(key).fields.find((f) => f.property === property)!;
  tables[nameOf(key)][rowIndex][spec.column] = value;
}
const label = (alias: string) => `${alias}`;

/** Planilha mínima: pessoa e dívidas com saldos 500 e 300 (e uma de valor inválido). */
function minimal(third: unknown) {
  const tables: Tables = {};
  for (const s of sheetSchemas) tables[s.name] = [[...s.headers]];
  const row = (key: SheetKey, id: string, props: Record<string, unknown>) => {
    const width = contractFor(key).headers.length;
    const r = Array<unknown>(width).fill("");
    r[0] = id;
    for (const [p, v] of Object.entries(props))
      r[contractFor(key).fields.find((f) => f.property === p)!.column] = v;
    tables[nameOf(key)].push(r);
  };
  row("people", "PES-1", { name: "Pessoa sintética" });
  const debt = (id: string, original: unknown, balance: unknown) =>
    row("debts", id, {
      personId: "PES-1",
      originalCents: original,
      adjustmentCents: 0,
      receivedCents: 0,
      balanceCents: balance,
      scheduledCents: 0,
      undatedCents: balance,
      overdueCents: 0,
      status: "Em aberto",
    });
  debt("DIV-1", 500, 500);
  debt("DIV-2", 300, 300);
  debt("DIV-3", third, 100);
  return tables;
}

describe("isolamento por registro, campo e indicador (#165)", () => {
  it("caminho saudável: sem cobertura incompleta e com formato anterior", () => {
    const s = assemble(fresh());
    expect(s.availability).toEqual({ unavailable: [], diagnostics: [] });
  });

  it("dívidas 500 e 300 + valor inválido: total indeterminado, nunca 800 nem zero", () => {
    const s = assemble(minimal("não é número"));
    expect(s.debts.map((d) => d.balanceCents)).toEqual([50000, 30000]);
    expect(s.availability?.incomplete).toEqual(["debts"]);
    expect(s.availability?.excluded).toEqual({ debts: 1 });
    const dash = buildDashboard(s);
    expect(dash.partial).toBe(true);
    expect(dash.totals.receivableCents).toBeNull();
    expect(dash.totals.netCents).toBeNull();
    expect(dash.totals.undatedCents).toBeNull();
    const rec = buildReceivables(s);
    expect(rec.rows).toHaveLength(2); // listas independentes preservadas
    expect(rec.totals.balanceCents).toBeNull();
    expect(rec.partial).toBe(true);
    expect(rec.rows.every((r) => r.debt.balanceCents !== null)).toBe(true);
    const attention = buildAttention(s, "2026-01-01");
    expect(
      attention.find((a) => a.kind === "undatedReceivables"),
    ).toMatchObject({
      cents: null,
      partial: true,
    });
  });

  it("localiza linha e coluna físicas sem expor valores", () => {
    const s = assemble(minimal("segredo-valor"));
    const d = s.availability!.diagnostics.find(
      (x) => x.field === "originalCents",
    )!;
    expect(d).toMatchObject({
      sheet: "Dívidas",
      category: "invalid_row",
      scope: "record",
      severity: "error",
      key: "debts",
      count: 1,
      locations: [{ row: 4, column: 8 }],
    });
    expect(JSON.stringify(s.availability)).not.toMatch(/segredo|DIV-|PES-/);
  });

  it("colunas reordenadas: a coluna reportada é a física, não a canônica", () => {
    const tables = minimal("x");
    const t = tables["Dívidas"];
    for (const row of t) [row[7], row[8]] = [row[8], row[7]];
    const d = assemble(tables).availability!.diagnostics.find(
      (x) => x.field === "originalCents",
    )!;
    expect(d.locations).toEqual([{ row: 4, column: 9 }]);
  });

  it("ID duplicado: nenhuma ocorrência vence e todas são localizadas", () => {
    const tables = minimal(300);
    tables["Dívidas"][3][0] = "DIV-1";
    const s = assemble(tables);
    expect(s.debts.map((d) => d.balanceCents)).toEqual([30000]);
    expect(s.debts.some((d) => d.id === "DIV-1")).toBe(false);
    const d = s.availability!.diagnostics.find(
      (x) => x.category === "duplicate_id",
    )!;
    expect(d.count).toBe(2);
    expect(d.locations).toEqual([
      { row: 2, column: 1 },
      { row: 4, column: 1 },
    ]);
    expect(affectedSheets(s.availability)).toEqual(["debts"]);
  });

  it("registro preenchido sem ID não some: isola, localiza e deixa o total desconhecido (F01)", () => {
    for (const blank of ["", "   ", null, undefined]) {
      const tables = minimal(100);
      tables["Dívidas"][3][0] = blank;
      const s = assemble(tables);
      expect(s.debts.map((d) => d.balanceCents)).toEqual([50000, 30000]);
      expect(s.availability?.incomplete).toEqual(["debts"]);
      expect(s.availability?.excluded).toEqual({ debts: 1 });
      expect(s.availability!.diagnostics[0]).toMatchObject({
        category: "missing_id",
        field: "id",
        scope: "record",
        locations: [{ row: 4, column: 1 }],
      });
      const total = buildDashboard(s).totals.receivableCents;
      expect(total).toBeNull(); // nunca 800 (80000) nem zero
    }
  });

  it("linha vazia ou só de fórmulas pré-preenchidas continua não sendo registro", () => {
    const tables = minimal(100);
    const width = tables["Dívidas"][0].length;
    const formulas = Array<unknown>(width).fill("");
    (tables["Dívidas"][0] as string[]).forEach((h, i) => {
      if (/\(auto\)/.test(h) && i !== 3) formulas[i] = 0;
    });
    tables["Dívidas"].push(formulas, Array<unknown>(width).fill(""), []);
    const s = assemble(tables);
    expect(s.availability).toEqual({ unavailable: [], diagnostics: [] });
    expect(s.debts).toHaveLength(3);
  });

  it("sem ID: coluna física reordenada, dependentes em cascata e modo estrito lança", () => {
    const tables = minimal(100);
    for (const row of tables["Dívidas"]) [row[0], row[1]] = [row[1], row[0]];
    tables["Dívidas"][3][1] = ""; // ID (agora na coluna física 2) ausente
    const d = assemble(tables).availability!.diagnostics[0];
    expect(d.locations).toEqual([{ row: 4, column: 2 }]);
    const lab = fresh();
    const debt = lab["Dívidas"][1][0];
    set(lab, "debts", "id", "");
    const s = assemble(lab);
    expect(s.debts.some((x) => x.id === debt)).toBe(false);
    expect(s.availability!.incomplete).toEqual(
      expect.arrayContaining(["debts", "installments"]),
    );
    expect(() =>
      readTable(
        sheetSchemas.find((x) => x.key === "debts")!,
        minimal(100)["Dívidas"].map((r, i) =>
          i === 3 ? ["", ...r.slice(1)] : r,
        ),
      ),
    ).toThrow("invalid_row");
  });

  it("ID repetido entre linha válida e linha inválida: nenhuma vence", () => {
    const tables = minimal(300);
    tables["Dívidas"][3][0] = "DIV-1"; // DIV-3 vira DIV-1 (original 300 válido)
    tables["Dívidas"][1][7] = "texto"; // a primeira DIV-1 fica inválida
    const s = assemble(tables);
    expect(s.debts.some((d) => d.id === "DIV-1")).toBe(false);
    expect(s.debts.map((d) => d.id)).toEqual(["DIV-2"]);
    expect(
      s.availability!.diagnostics.some((d) => d.category === "duplicate_id"),
    ).toBe(true);
  });

  it("erro de fórmula em campo financeiro exclui o registro; em campo descritivo só o isola", () => {
    const financial = minimal(300);
    financial["Dívidas"][1][10] = "#REF!";
    const f = assemble(financial);
    expect(f.debts).toHaveLength(2);
    expect(f.availability?.incomplete).toEqual(["debts"]);
    const descriptive = minimal(300);
    descriptive["Dívidas"][1][4] = "#REF!";
    const d = assemble(descriptive);
    expect(d.debts).toHaveLength(3);
    expect(d.debts[0].description).toBeNull();
    expect(d.debts[0].balanceCents).toBe(50000);
    expect(d.availability?.incomplete).toBeUndefined();
    expect(d.availability?.diagnostics[0]).toMatchObject({
      scope: "field",
      severity: "warning",
      category: "formula_error",
      field: "description",
    });
    expect(buildDashboard(d).totals.receivableCents).toBe(90000);
    expect(JSON.stringify(d.availability)).not.toContain("#REF");
  });

  it("referência inválida isola o registro e propaga aos dependentes em cascata", () => {
    const tables = fresh();
    set(tables, "debts", "personId", "PES-INEXISTENTE");
    const s = assemble(tables);
    const dependents = s.availability!.diagnostics.filter(
      (d) => d.category === "dependency_unavailable",
    );
    expect(dependents.length).toBeGreaterThan(0);
    expect(s.availability!.incomplete).toEqual(
      expect.arrayContaining(["debts", "installments"]),
    );
    expect(s.availability!.incomplete).not.toContain("payables");
    // Pagar é independente: lista e total preservados.
    expect(buildPayables(s, "2026-01-01").totals.balanceCents).not.toBeNull();
    expect(buildDashboard(s).totals.payableCents).not.toBeNull();
    expect(buildDashboard(s).totals.receivableCents).toBeNull();
  });

  it("destino com exclusão de identidade ilegível não vira 'referência inválida'", () => {
    const tables = fresh();
    set(tables, "debts", "id", 123456); // ID ilegível
    const s = assemble(tables);
    const categories = s.availability!.diagnostics.map((d) => d.category);
    expect(categories).toContain("invalid_row");
    expect(categories).not.toContain("invalid_reference");
    expect(s.availability!.incomplete).toContain("debts");
  });

  it("agregados derivados: aba-fonte incompleta torna indeterminados os indicadores dependentes", () => {
    const tables = fresh();
    set(tables, "receipts", "amountCents", "texto");
    const s = assemble(tables);
    expect(indicatorCoverage(s, "debts")).toBe("indeterminate");
    expect(indicatorCoverage(s, "payables")).toBe("available");
    expect(moduleCoverage(s, "receivables")).toBe("partial");
    expect(moduleCoverage(s, "payables")).toBe("available");
    expect(buildReceivables(s).totals.balanceCents).toBeNull();
    expect(buildReceivables(s).rows.length).toBeGreaterThan(0);
  });

  it("cópia de resumo é bloqueada com cobertura incompleta", () => {
    const tables = fresh();
    set(tables, "receipts", "amountCents", "texto");
    const s = assemble(tables);
    expect(() => collectOpenItems(s, s.people[0].id, "2026-01-01")).toThrow(
      "incomplete",
    );
  });

  it("divergência de saldo/rateio exclui só os registros afetados", () => {
    const tables = fresh();
    set(tables, "participants", "balanceCents", 123.45);
    const s = assemble(tables);
    expect(s.availability!.incomplete).toEqual(["participants"]);
    expect(s.participants.length).toBeGreaterThan(0);
    expect(s.availability!.diagnostics[0]).toMatchObject({
      category: "balance_mismatch",
      scope: "record",
    });
  });

  it("agenda: itens validados permanecem e os totais ficam desconhecidos", () => {
    const tables = fresh();
    set(tables, "payments", "amountCents", "texto");
    const s = assemble(tables);
    const month = s.installments.find((i) => i.dueDate)!.dueDate!.slice(0, 7);
    const agenda = buildAgenda(s, month, "2026-01-01");
    expect(agenda.partial).toBe(true);
    expect(agenda.totals.paidCents).toBeNull();
    expect(agenda.items.length).toBeGreaterThan(0);
    // Subtotal por dia também não pode ser uma soma parcial apresentada como completa.
    const day = agenda.items.find((i) => i.kind === "receivable" && !i.settled);
    if (day) {
      expect(summarizeDay([day]).receivable.cents).not.toBeNull();
      expect(
        summarizeDay([day], { receivable: false, payable: true }).receivable
          .cents,
      ).toBeNull();
      expect(
        summarizeDay([day], { receivable: false, payable: true }).receivable
          .count,
      ).toBe(1);
    }
  });

  it("recuperação: corrigir a célula e ler de novo restaura a cobertura", () => {
    const broken = minimal("x");
    expect(assemble(broken).availability?.incomplete).toEqual(["debts"]);
    const healed = minimal(100);
    const s = assemble(healed);
    expect(s.availability).toEqual({ unavailable: [], diagnostics: [] });
    expect(buildDashboard(s).totals.receivableCents).toBe(90000);
  });

  it("a cobertura sobrevive a filtro por pessoa e às projeções de privacidade", () => {
    const s = assemble(minimal("x"));
    expect(buildDashboard(s, "PES-1").totals.receivableCents).toBeNull();
    const alias = (_: string, n: number) => label(`A${n}`);
    expect(anonymizeSnapshot(s, alias).availability).toEqual(s.availability);
    expect(redactSnapshotAmounts(s, alias).availability).toEqual(
      s.availability,
    );
  });

  it("lista de campos descritivos existe no contrato e não é vínculo, valor nem vocabulário", () => {
    for (const [key, names] of Object.entries(descriptiveFields))
      for (const name of names) {
        const spec = contractFor(key as SheetKey).fields.find(
          (f) => f.property === name,
        );
        expect(spec, `${key}.${name}`).toBeDefined();
        expect(spec).toMatchObject({ type: "text" });
        expect(spec!.ref).toBeUndefined();
        expect(spec!.vocabulary).toBeUndefined();
      }
  });

  it("o mapa de fontes de indicadores cobre toda referência filho→pai do contrato", () => {
    // Ponteiros que não alimentam colunas calculadas do destino (ex.: "acordo ativo" do grupo).
    const pointers = ["debtGroups→agreements", "debts→settlements"];
    for (const link of referenceLinks)
      if (
        link.to !== "people" &&
        link.from !== link.to &&
        !pointers.includes(`${link.from}→${link.to}`)
      )
        expect(indicatorClosure(link.to), `${link.from}→${link.to}`).toContain(
          link.from,
        );
  });
});
