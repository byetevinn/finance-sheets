import { describe, expect, it } from "vitest";
import { buildEventDetail } from "../../src/features/events/lib/event-model";
import { generateLab } from "../../src/data/lab/lab-seeds";
import { assembleSnapshot } from "../../src/data/sheets/assemble-snapshot";
import { sheetSchemas } from "../../src/data/sheets/schema";

const assemble = (tables: Record<string, unknown[][]>) =>
  assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );

describe("modelo real de eventos × oráculo do laboratório (#163/#164)", () => {
  for (const scenario of ["basic", "complete", "limits"] as const)
    for (const seed of [1, 7, 42])
      it(`${scenario}/${seed}: buildEventDetail concilia saldos, rateios e total do evento`, () => {
        const { tables, oracle } = generateLab(scenario, { seed });
        const snapshot = assemble(tables);
        for (const [eventId, want] of Object.entries(oracle.events)) {
          const detail = buildEventDetail(snapshot, eventId)!;
          expect(detail.costCents).toBe(want.totalCents);
          expect(detail.reconciles).toBe(true);
          expect(detail.balanceSumCents).toBe(0);
          expect(detail.participants.every((p) => !p.diverges)).toBe(true);
          expect(
            Object.fromEntries(
              detail.participants.map((p) => [
                p.participant.personId,
                p.participant.balanceCents,
              ]),
            ),
          ).toEqual(want.balanceByPerson);
          expect(detail.expenses.every((x) => !x.splitMismatch)).toBe(true);
          // Estornos reduzem o total por categoria (negativos), sem duplicar.
          expect(
            detail.categories.reduce((s, c) => s + (c.totalCents ?? 0), 0),
          ).toBe(want.totalCents);
          // As sugestões provisórias quitam exatamente os saldos, em centavos.
          const left = new Map(
            detail.participants.map((p) => [
              p.participant.personId!,
              p.participant.balanceCents!,
            ]),
          );
          for (const s of detail.suggestions) {
            left.set(s.debtorId, left.get(s.debtorId)! + s.amountCents);
            left.set(s.creditorId, left.get(s.creditorId)! - s.amountCents);
          }
          expect([...left.values()].every((v) => v === 0)).toBe(true);
        }
      });
  it("divergência no saldo de participante é exibida pelo app (não corrigida)", () => {
    const { tables } = generateLab("complete", { seed: 1 });
    const bad = structuredClone(tables);
    const headers = bad["Participantes"][0] as string[];
    bad["Participantes"][1][headers.indexOf("Saldo líquido (auto)")] = 123.45;
    // A validação integral recusa a aba; a produção isola só o participante e deixa os
    // agregados de evento desconhecidos em vez de exibir saldo, conciliação ou sugestão falsos.
    const snapshot = assemble(bad);
    expect(snapshot.availability?.incomplete).toContain("participants");
    expect(snapshot.availability?.unavailable).toEqual([]);
    const detail = buildEventDetail(snapshot, snapshot.events[0].id)!;
    expect(detail.partial).toBe(true);
    expect(detail.balanceSumCents).toBeNull();
    expect(detail.suggestions).toEqual([]);
  });
});
