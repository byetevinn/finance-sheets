import { describe, expect, it } from "vitest";
import { generateInconsistent, labFaults } from "../lab/lab-faults";
import { generateLab, type LabCase, type LabScenario } from "../lab/lab-seeds";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { READ_LIMITS } from "../sheets/read-sheet-values";
import { sheetSchemas } from "../sheets/schema";
import { snapshotFromTables } from "../fixture-data-source";

function assemble(tables: LabCase["tables"]) {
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
const sum = (values: (number | null)[]) =>
  values.reduce<number>((s, v) => s + (v ?? 0), 0);

describe("gerador determinístico do laboratório (#163)", () => {
  it("materializa os totais do grupo da seed auditada", () => {
    const snap = assemble(generateLab("complete", { seed: 1 }).tables);
    expect(snap.debtGroups[0]).toMatchObject({
      originalCents: 578106,
      balanceCents: 379959,
    });
  });
  it("mesmo cenário e seed geram as mesmas tabelas; seeds diferentes divergem", () => {
    for (const scenario of scenarios.filter((s) => s !== "empty"))
      expect(generateLab(scenario, { seed: 7, volume: 120 }).tables).toEqual(
        generateLab(scenario, { seed: 7, volume: 120 }).tables,
      );
    expect(generateLab("basic", { seed: 1 }).tables).not.toEqual(
      generateLab("basic", { seed: 2 }).tables,
    );
  });
  it("todos os cenários válidos são lidos pelos dois pontos de entrada sem indisponibilidade nem diagnóstico", () => {
    for (const scenario of scenarios) {
      const { tables } = generateLab(scenario, { seed: 5, volume: 150 });
      const real = assemble(tables);
      expect(real.availability?.unavailable, scenario).toEqual([]);
      expect(real.diagnostics, scenario).toEqual([]);
      const fixture = snapshotFromTables(tables);
      expect(JSON.parse(JSON.stringify(fixture))).toEqual(
        JSON.parse(JSON.stringify({ ...real, availability: undefined })),
      );
    }
  });
  it("concilia o app com o oráculo independente em centavos, para várias seeds", () => {
    for (const scenario of ["basic", "complete", "limits"] as const)
      for (const seed of [1, 2, 3, 11, 42]) {
        const { tables, oracle } = generateLab(scenario, { seed });
        const snap = assemble(tables);
        for (const [personId, want] of Object.entries(oracle.perPerson)) {
          const debts = snap.debts.filter((d) => d.personId === personId);
          expect(sum(debts.map((d) => d.originalCents))).toBe(
            want.originalCents,
          );
          expect(sum(debts.map((d) => d.receivedCents))).toBe(
            want.receivedCents,
          );
          expect(sum(debts.map((d) => d.balanceCents))).toBe(want.balanceCents);
          const received = snap.receipts.filter((r) => r.personId === personId);
          expect(sum(received.map((r) => r.amountCents))).toBe(
            want.receivedCents,
          );
        }
        expect(sum(snap.payables.map((p) => p.originalCents))).toBe(
          oracle.payables.originalCents,
        );
        expect(sum(snap.payments.map((p) => p.amountCents))).toBe(
          oracle.payables.paidCents,
        );
        expect(sum(snap.payables.map((p) => p.balanceCents))).toBe(
          oracle.payables.balanceCents,
        );
        for (const [eventId, want] of Object.entries(oracle.events)) {
          expect(snap.events.find((e) => e.id === eventId)?.totalCents).toBe(
            want.totalCents,
          );
          for (const p of snap.participants.filter(
            (x) => x.eventId === eventId,
          ))
            expect(p.balanceCents).toBe(want.balanceByPerson[p.personId!]);
          expect(
            sum(
              snap.participants
                .filter((x) => x.eventId === eventId)
                .map((p) => p.balanceCents),
            ),
          ).toBe(0);
        }
      }
  });
  it("cenário limite cobre 1 centavo, valor alto, data ausente com competência e nome ausente", () => {
    const { tables, model } = generateLab("limits");
    const snap = assemble(tables);
    expect(snap.debts.map((d) => d.originalCents)).toEqual(
      expect.arrayContaining([1, 99999999999]),
    );
    expect(
      snap.receipts.some(
        (r) =>
          r.date === null &&
          r.monthBasis === "Competência da parcela" &&
          r.referenceMonth,
      ),
    ).toBe(true);
    expect(snap.people.some((p) => p.name === null)).toBe(true);
    expect(model.events.some((e) => e.participantIds.length >= 6)).toBe(true);
  });
  it("volume respeita os limites de leitura (#81) e é recusado acima deles", () => {
    for (const seed of [1, 2, 42]) {
      const { tables } = generateLab("volume", { seed, volume: 3333 });
      expect(
        Object.values(tables).every((rows) => rows.length <= READ_LIMITS.rows),
      ).toBe(true);
    }
    for (const volume of [0, 3334, 1.5, NaN, Infinity])
      expect(() => generateLab("volume", { volume })).toThrow(
        "volume_exceeds_read_limits",
      );
    for (const seed of [-1, 1.5, NaN, Infinity, 0x100000000])
      expect(() => generateLab("basic", { seed })).toThrow("invalid_seed");
    const { tables } = generateLab("volume", { volume: 3000 });
    expect(tables["Dívidas"]).toHaveLength(3001);
    expect(tables["Dívidas"].length).toBeLessThanOrEqual(READ_LIMITS.rows);
    const cells = sheetSchemas.reduce(
      (s, x) => s + tables[x.name].length * x.headers.length,
      0,
    );
    expect(cells).toBeLessThan(READ_LIMITS.cells);
    expect(() => generateLab("volume", { volume: READ_LIMITS.rows })).toThrow(
      "volume_exceeds_read_limits",
    );
  });
});

describe("cenário inconsistente: erros intencionais isolados (#163)", () => {
  for (const fault of labFaults)
    it(`${fault.id} isola ${fault.entity} com ${fault.category}`, () => {
      const { tables } = generateInconsistent(fault.id);
      const snap = assemble(tables);
      expect(snap.availability?.unavailable).toContain(fault.entity);
      expect(snap.availability?.diagnostics.map((d) => d.category)).toContain(
        fault.category,
      );
      // Pessoas é a raiz das referências: sua falha bloqueia dependentes (propagação esperada).
      if (fault.entity !== "people") {
        expect(snap.availability?.unavailable).not.toContain("people");
        expect(snap.availability?.unavailable).not.toContain("payables");
      }
      expect(JSON.stringify(snap.availability)).not.toMatch(
        /INEXISTENTE|01\/02|10\.005|#REF/,
      );
    });
});
