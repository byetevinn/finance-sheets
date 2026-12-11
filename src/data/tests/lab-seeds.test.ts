import { describe, expect, it } from "vitest";
import { generateInconsistent, labFaults } from "../lab/lab-faults";
import {
  assertLabDimensions,
  assertLabTables,
  LAB_GRID_ROWS,
  LAB_MAX_VOLUME,
  LabLimitError,
} from "../lab/lab-limits";
import { emptyModel } from "../lab/lab-model";
import { allocate } from "../lab/lab-model-kit";
import { validateModel } from "../lab/lab-model-validate";
import { generateLab, type LabCase, type LabScenario } from "../lab/lab-seeds";
import { snapshotFromTables } from "../fixture-data-source";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { READ_LIMITS } from "../sheets/read-sheet-values";
import { sheetSchemas } from "../sheets/schema";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";
import { affectedSheets } from "../../domain/availability";

export function assemble(tables: LabCase["tables"]) {
  return assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
}
const scenarios: LabScenario[] = [
  "empty",
  "basic",
  "complete",
  "limits",
  "volume",
];
const code = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (e) {
    return (
      (e as { code?: string; message: string }).code ?? (e as Error).message
    );
  }
};

describe("gerador determinístico do laboratório (#163)", () => {
  it("mesmo cenário e seed geram as mesmas tabelas e o mesmo oráculo; seeds diferentes divergem", () => {
    for (const scenario of scenarios.filter((s) => s !== "empty")) {
      const a = generateLab(scenario, { seed: 7, volume: 120 });
      const b = generateLab(scenario, { seed: 7, volume: 120 });
      expect(a.tables).toEqual(b.tables);
      expect(a.oracle).toEqual(b.oracle);
    }
    expect(generateLab("basic", { seed: 1 }).tables).not.toEqual(
      generateLab("basic", { seed: 2 }).tables,
    );
  });
  it("todos os cenários válidos são lidos pelos dois pontos de entrada sem indisponibilidade nem diagnóstico", () => {
    for (const scenario of scenarios)
      for (const seed of [1, 5, 42]) {
        const { tables } = generateLab(scenario, { seed, volume: 150 });
        const real = assemble(tables);
        expect(
          affectedSheets(real.availability),
          `${scenario}/${seed}`,
        ).toEqual([]);
        expect(real.diagnostics, `${scenario}/${seed}`).toEqual([]);
        expect(JSON.parse(JSON.stringify(snapshotFromTables(tables)))).toEqual(
          JSON.parse(JSON.stringify({ ...real, availability: undefined })),
        );
      }
  });
  it("o cenário completo cobre relações, versões, datas ausentes, competências, estornos, câmbio e acertos", () => {
    const { tables, model } = generateLab("complete", { seed: 1 });
    const snap = assemble(tables);
    const has = <T>(rows: T[], test: (row: T) => boolean) => rows.some(test);
    expect(
      has(snap.installments, (i) => i.planState === "Substituída") &&
        has(snap.installments, (i) => i.version === 2),
    ).toBe(true);
    expect(has(snap.installments, (i) => i.dueDate === null)).toBe(true);
    expect(
      has(
        snap.receipts,
        (r) => r.date === null && r.monthBasis === "Competência da parcela",
      ),
    ).toBe(true);
    expect(
      has(
        snap.receipts,
        (r) => r.monthBasis === "Sem referência" && r.referenceMonth === null,
      ),
    ).toBe(true);
    expect(has(snap.receipts, (r) => r.installmentId === null)).toBe(true);
    expect(
      has(
        snap.payments,
        (p) => p.date === null && p.monthBasis === "Competência da conta",
      ),
    ).toBe(true);
    expect(has(snap.payments, (p) => p.monthBasis === "Sem referência")).toBe(
      true,
    );
    expect(
      has(snap.expenses, (x) => x.currency === "USD" && x.exchangeRate !== 1),
    ).toBe(true);
    expect(
      has(
        snap.expenses,
        (x) =>
          x.kind === "Estorno" &&
          (x.amountCents ?? 0) < 0 &&
          x.reversalId !== null,
      ),
    ).toBe(true);
    expect(
      has(
        snap.settlements,
        (s) =>
          s.kind === "Transferência" &&
          s.parentId !== null &&
          s.status === "Cancelado",
      ),
    ).toBe(true);
    expect(snap.agreements.map((a) => `${a.scope}:${a.status}`).sort()).toEqual(
      ["Dívida:Ativo", "Grupo:Ativo", "Grupo:Substituído"],
    );
    expect(snap.history.map((h) => h.kind)).toEqual([
      "Criação",
      "Renegociação",
    ]);
    expect(snap.debtGroups[0].activeAgreementId).toBe("ACD-001");
    expect(model.debts.some((d) => d.adjustmentCents > 0)).toBe(true);
    expect(
      snap.debts.some(
        (d) => d.scheduledCents === null && d.overdueCents === null,
      ),
    ).toBe(true);
  });
  it("cenário limite cobre 1 centavo, valor alto, data ausente, nome ausente e rateio de resto", () => {
    const { tables, model } = generateLab("limits");
    const snap = assemble(tables);
    expect(snap.debts.map((d) => d.originalCents)).toEqual(
      expect.arrayContaining([1, 999999999]),
    );
    expect(
      snap.receipts.some(
        (r) => r.date === null && r.monthBasis === "Competência da parcela",
      ),
    ).toBe(true);
    expect(snap.people.some((p) => p.name === null)).toBe(true);
    expect(model.events.some((e) => e.participantIds.length === 11)).toBe(true);
    expect(snap.splits.some((s) => s.shareCents === 0)).toBe(true);
  });
  it("allocate conserva o total, inclusive negativo, e não desvia mais de 1 centavo do ideal", () => {
    for (const cents of [0, 1, 3, 10001, -1, -10001, 999999999])
      for (const n of [1, 2, 3, 7, 11]) {
        const parts = allocate(cents, n);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(cents);
        expect(parts.every((p) => Math.abs(p - cents / n) < 1)).toBe(true);
      }
  });
});

describe("modelo-fonte: cenários inválidos são recusados antes de renderizar (#163)", () => {
  const base = () => generateLab("complete", { seed: 1 }).model;
  const mutations: [string, (m: ReturnType<typeof base>) => void, string][] = [
    [
      "ID duplicado",
      (m) => (m.people[1].id = m.people[0].id),
      "invalid_lab_model:duplicate_id",
    ],
    [
      "recebimento sem parcela da dívida",
      (m) => (m.debts[0].receipts[0].installmentId = "PAR-003-2"),
      "invalid_lab_model:receipt_installment",
    ],
    [
      "rateio que não soma",
      (m) => (m.events[0].expenses[0].shares[0] += 1),
      "invalid_lab_model:shares_total",
    ],
    [
      "câmbio inexato",
      (m) => (m.events[0].expenses[1].exchangeRate = 5.123),
      "invalid_lab_model:fx_not_exact",
    ],
    [
      "estorno positivo",
      (m) => {
        m.events[0].expenses[2].cents = 5;
        m.events[0].expenses[2].shares = [5, 0, 0];
      },
      "invalid_lab_model:reversal_sign",
    ],
    [
      "grupo com dívida de outra pessoa",
      (m) => (m.debts[0].personId = "PES-006"),
      "invalid_lab_model:group_person",
    ],
    [
      "ajuste sem histórico",
      (m) => (m.debts[2].adjustmentCents += 1),
      "invalid_lab_model:adjustment_history",
    ],
    [
      "centavos fracionários",
      (m) => (m.debts[0].originalCents = 10.5),
      "invalid_lab_model:cents",
    ],
    [
      "acerto sem evento",
      (m) => (m.settlements[0].eventId = "EVE-999"),
      "invalid_lab_model:settlement_event",
    ],
  ];
  for (const [name, mutate, expected] of mutations)
    it(`recusa: ${name}`, () => {
      const model = base();
      mutate(model);
      expect(code(() => validateModel(model))).toBe(expected);
    });
  it("modelo vazio é válido", () =>
    expect(() => validateModel(emptyModel())).not.toThrow());
});

describe("limites do gerador (#81/F5)", () => {
  it("valida cenário, seed e volume inteiros e finitos, com fronteiras", () => {
    for (const seed of [
      -1,
      1.5,
      NaN,
      Infinity,
      0x100000000,
      "1" as unknown as number,
    ])
      expect(code(() => generateLab("basic", { seed }))).toBe("invalid_seed");
    for (const volume of [0, -5, 1.5, NaN, Infinity, "9" as unknown as number])
      expect(code(() => generateLab("volume", { volume }))).toBe(
        "invalid_volume",
      );
    for (const volume of [LAB_MAX_VOLUME + 1, 9999, 1e9])
      expect(code(() => generateLab("volume", { volume }))).toBe(
        "volume_exceeds_read_limits",
      );
    expect(code(() => generateLab("inexistente" as LabScenario, {}))).toBe(
      "unknown_scenario",
    );
    expect(code(() => generateLab("basic", { seed: 0 }))).toBe("ok");
    expect(code(() => generateLab("basic", { seed: 0xffffffff }))).toBe("ok");
    expect(code(() => generateLab("volume", { volume: 1 }))).toBe("ok");
  });
  it("no volume máximo, todas as tabelas respeitam linhas, colunas, células e bytes (todas as abas, seeds distintas)", () => {
    for (const [seed, volume] of [
      [1, LAB_MAX_VOLUME],
      [99, 500],
    ]) {
      const { tables } = generateLab("volume", { seed, volume });
      expect(Object.keys(tables)).toHaveLength(14);
      let cells = 0;
      for (const [name, rows] of Object.entries(tables)) {
        expect(rows.length, name).toBeLessThanOrEqual(LAB_GRID_ROWS);
        expect(
          Math.max(...rows.map((r) => r.length)),
          name,
        ).toBeLessThanOrEqual(READ_LIMITS.columns);
        cells += rows.length * rows[0].length;
      }
      expect(cells).toBeLessThan(READ_LIMITS.cells);
      expect(
        Math.max(...Object.values(tables).map((r) => r.length)),
      ).toBeLessThanOrEqual(LAB_GRID_ROWS);
      expect(
        new TextEncoder().encode(JSON.stringify(tables)).length,
      ).toBeLessThan(READ_LIMITS.bytes);
    }
  });
  it("a grade sintética alocada cabe nas 2.000.000 células do adaptador", () => {
    const allocated = buildSyntheticStructure()
      .sheets.filter((s) => s.operational)
      .reduce((n, s) => n + s.grid!.rows * s.grid!.columns, 0);
    expect(allocated).toBeLessThanOrEqual(READ_LIMITS.cells);
  });
  it("assertLabTables rejeita sem truncar: linhas, colunas, células e bytes", () => {
    const row = (n: number) => Array.from({ length: n }, () => "x");
    const fourteen = (rows: number, columns: number) =>
      Array.from({ length: 14 }, () => ({ rows, columns }));
    expect(
      code(() =>
        assertLabTables({
          A: Array.from({ length: LAB_GRID_ROWS + 1 }, () => row(1)),
        }),
      ),
    ).toBe("rows_exceed_limit");
    expect(
      code(() => assertLabTables({ A: [row(READ_LIMITS.columns + 1)] })),
    ).toBe("columns_exceed_limit");
    // Células: dimensões declaradas, sem alocar 18 milhões de células só para provar o limite.
    expect(code(() => assertLabDimensions(fourteen(LAB_GRID_ROWS, 256)))).toBe(
      "cells_exceed_limit",
    );
    expect(code(() => assertLabDimensions(fourteen(LAB_GRID_ROWS, 28)))).toBe(
      "ok",
    );
    expect(
      code(() => assertLabTables({ A: [["x".repeat(READ_LIMITS.bytes)]] })),
    ).toBe("bytes_exceed_limit");
    expect(new LabLimitError("x").code).toBe("x");
  });
});

describe("cenário inconsistente: erros intencionais isolados (#163)", () => {
  for (const fault of labFaults)
    it(`${fault.id} isola ${fault.entity} com ${fault.category}`, () => {
      const { tables } = generateInconsistent(fault.id);
      const snap = assemble(tables);
      expect(affectedSheets(snap.availability)).toContain(fault.entity);
      expect(snap.availability?.diagnostics.map((d) => d.category)).toContain(
        fault.category,
      );
      // Pessoas é a raiz das referências: sua falha bloqueia dependentes (propagação esperada).
      if (fault.entity !== "people") {
        expect(affectedSheets(snap.availability)).not.toContain("people");
        expect(affectedSheets(snap.availability)).not.toContain("payables");
      }
      expect(JSON.stringify(snap.availability)).not.toMatch(
        /INEXISTENTE|01\/02|10\.005|#REF/,
      );
    });
});
