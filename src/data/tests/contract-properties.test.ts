import { describe, expect, it } from "vitest";
import { snapshotFromTables } from "../fixture-data-source";
import { generateInconsistent, labFaults } from "../lab/lab-faults";
import { equalSplit } from "../lab/lab-model";
import { generateLab, mulberry32, type LabTables } from "../lab/lab-seeds";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { entityContracts } from "../sheets/contract";
import { sheetSchemas } from "../sheets/schema";

/**
 * Propriedades e mutações determinísticas (#164): seeds fixas e reproduzíveis, pontos de entrada
 * reais (`assembleSnapshot` = produção; `snapshotFromTables` = fixture), sem Google, sem E2E.
 */
const seeds = [1, 2, 3, 5, 8, 13, 21, 34];
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;
function assemble(tables: LabTables) {
  return assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
}
function dataOf(snapshot: ReturnType<typeof assemble>) {
  return plain({ ...snapshot, availability: undefined });
}
/** Reordena colunas e insere colunas extras (exceto Grupos, cuja área auxiliar é delimitada). */
function scramble(tables: LabTables, seed: number): LabTables {
  const rand = mulberry32(seed * 977);
  const out: LabTables = {};
  for (const [name, rows] of Object.entries(tables)) {
    if (name === "Grupos de dívidas" || !rows.length) {
      out[name] = rows;
      continue;
    }
    const width = rows[0].length;
    const order = Array.from({ length: width }, (_, i) => i).sort(
      () => rand() - 0.5,
    );
    const extra = Math.floor(rand() * (width + 1));
    out[name] = rows.map((row, r) => {
      const next = order.map((i) => row[i]);
      next.splice(extra, 0, r === 0 ? "Extensão fictícia" : "ignorado");
      return next;
    });
  }
  return out;
}

describe("propriedades do adaptador (#164)", () => {
  it("reordenação e colunas extras não alteram o snapshot (várias seeds e cenários)", () => {
    for (const scenario of ["basic", "complete", "limits"] as const)
      for (const seed of seeds) {
        const { tables } = generateLab(scenario, { seed });
        const base = assemble(tables);
        const moved = assemble(scramble(tables, seed));
        expect(moved.availability?.unavailable, `${scenario}/${seed}`).toEqual(
          [],
        );
        expect(dataOf(moved)).toEqual(dataOf(base));
      }
  });
  it("produção e fixture produzem o mesmo snapshot nas entradas válidas", () => {
    for (const scenario of ["empty", "basic", "complete", "limits"] as const)
      for (const seed of seeds) {
        const { tables } = generateLab(scenario, { seed });
        expect(plain(snapshotFromTables(tables))).toEqual(
          dataOf(assemble(tables)),
        );
      }
  });
  it("campos opcionais ausentes viram nulos; campos obrigatórios ausentes isolam só a aba", () => {
    const { tables } = generateLab("complete", { seed: 4 });
    for (const entity of entityContracts) {
      if (entity.key === "debtGroups") continue;
      for (const spec of entity.fields.filter((f) => f.property !== "id")) {
        const cut: LabTables = structuredClone(tables);
        cut[entity.name] = cut[entity.name].map((row, r) => {
          const next = [...row];
          if (r === 0) next[spec.column] = `Removido ${spec.column}`;
          return next;
        });
        const snap = assemble(cut);
        const label = `${entity.key}.${spec.property}`;
        if (spec.optional)
          expect(snap.availability?.unavailable, label).not.toContain(
            entity.key,
          );
        else {
          expect(snap.availability?.unavailable, label).toContain(entity.key);
          expect(
            snap.availability?.diagnostics.find((d) => d.sheet === entity.name)
              ?.category,
            label,
          ).toBe("missing_field");
        }
      }
    }
  });
  it("IDs duplicados em qualquer entidade com duas linhas isolam a aba", () => {
    const { tables } = generateLab("complete", { seed: 6 });
    for (const entity of entityContracts) {
      const rows = tables[entity.name];
      if (rows.length < 3) continue;
      const cut = structuredClone(tables);
      cut[entity.name][2][0] = cut[entity.name][1][0];
      const snap = assemble(cut);
      expect(snap.availability?.unavailable, entity.key).toContain(entity.key);
      expect(
        snap.availability?.diagnostics.map((d) => d.category),
        entity.key,
      ).toContain("duplicate_id");
    }
  });
  it("rateio igual conserva centavos e difere no máximo 1 centavo entre partes", () => {
    const rand = mulberry32(99);
    for (let i = 0; i < 500; i++) {
      const cents = Math.floor(rand() * 10_000_000);
      const n = 1 + Math.floor(rand() * 12);
      const parts = equalSplit(
        cents,
        Array.from({ length: n }, (_, k) => String(k)),
      );
      expect(parts.reduce((s, v) => s + v, 0)).toBe(cents);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
    }
  });
});

describe("mutações, privacidade e recuperação (#164)", () => {
  it("toda falta intencional é rejeitada pela fixture e isolada pela produção", () => {
    for (const fault of labFaults) {
      const { tables } = generateInconsistent(fault.id, 9);
      expect(() => snapshotFromTables(tables), fault.id).toThrow();
      expect(assemble(tables).availability?.unavailable, fault.id).toContain(
        fault.entity,
      );
    }
  });
  it("diagnósticos expõem somente aba, campo, categoria e ação, nunca valores de célula", () => {
    for (const fault of labFaults) {
      const { tables } = generateInconsistent(fault.id, 9);
      for (const diagnostic of assemble(tables).availability?.diagnostics ?? [])
        expect(Object.keys(diagnostic).sort()).toEqual([
          "action",
          "category",
          "field",
          "severity",
          "sheet",
        ]);
    }
  });
  it("entidades independentes mantêm seus registros e a correção restaura a disponibilidade", () => {
    const fault = labFaults.find((f) => f.id === "dangling_receipt_debt")!;
    const { tables, oracle } = generateInconsistent(fault.id, 3);
    const broken = assemble(tables);
    expect(broken.receipts).toEqual([]);
    expect(
      broken.payables.reduce((s, p) => s + (p.originalCents ?? 0), 0),
    ).toBe(oracle.payables.originalCents);
    const healed = assemble(generateLab("complete", { seed: 3 }).tables);
    expect(healed.availability?.unavailable).toEqual([]);
    expect(healed.receipts.length).toBeGreaterThan(0);
  });
});
