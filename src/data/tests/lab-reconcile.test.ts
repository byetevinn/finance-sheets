import { describe, expect, it } from "vitest";
import { snapshotFromTables } from "../fixture-data-source";
import { contractFor } from "../sheets/contract";
import { reconcile } from "../lab/lab-reconcile";
import {
  generateLab,
  labFromModel,
  type LabCase,
  type LabScenario,
} from "../lab/lab-seeds";
import { sheetSchemas } from "../sheets/schema";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { openTotals } from "../../domain/selectors";
import { monthlyTotals } from "../../domain/monthly";
import type { SheetKey } from "../../domain/availability";

const assemble = (tables: LabCase["tables"]) =>
  assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
const seeds = [1, 2, 3, 11, 42];

/** Altera uma célula pelo nome de propriedade do contrato (linha 1 = primeiro registro). */
function cell(
  tables: LabCase["tables"],
  key: SheetKey,
  property: string,
  change: (value: unknown) => unknown,
  row = 1,
) {
  const contract = contractFor(key);
  const spec = contract.fields.find((f) => f.property === property)!;
  const cells = tables[contract.name][row];
  cells[spec.column] = change(cells[spec.column]);
}
const plus = (n: number) => (v: unknown) => Number(v) + n;

describe("conciliação app × oráculo independente em centavos (#163)", () => {
  for (const scenario of [
    "empty",
    "basic",
    "complete",
    "limits",
    "volume",
  ] as LabScenario[])
    it(`${scenario}: seletores reais do app conciliam com o oráculo, em várias seeds`, () => {
      for (const seed of scenario === "empty" ? [1] : seeds) {
        const lab = generateLab(scenario, { seed, volume: 200 });
        expect(
          reconcile(assemble(lab.tables), lab.oracle),
          `${scenario}/${seed}`,
        ).toEqual([]);
        expect(
          reconcile(snapshotFromTables(lab.tables), lab.oracle),
          `${scenario}/${seed} fixture`,
        ).toEqual([]);
      }
    });
  it("exercita os seletores reais: totais e série mensal não vazios no cenário completo", () => {
    const lab = generateLab("complete", { seed: 1 });
    const snap = assemble(lab.tables);
    expect(openTotals(snap).receivableCents).toBeGreaterThan(0);
    expect(monthlyTotals(snap).length).toBeGreaterThan(4);
    expect(lab.oracle.receipts.outsideMonthsCents).toBeGreaterThan(0); // recebimento sem referência: só total histórico
  });
  it("grupos informativos não dobram o total: soma só das dívidas individuais", () => {
    const lab = generateLab("complete", { seed: 1 });
    const snap = assemble(lab.tables);
    const debts = snap.debts.reduce((s, d) => s + (d.balanceCents ?? 0), 0);
    expect(openTotals(snap).receivableCents).toBe(debts);
    expect(snap.debtGroups[0].balanceCents).toBeGreaterThan(0);
    expect(openTotals(snap).receivableCents).not.toBe(
      debts + snap.debtGroups[0].balanceCents!,
    );
  });
  it("saldo desconhecido é diferente de zero: total desconhecido no app e no oráculo", () => {
    const base = generateLab("complete", { seed: 1 });
    const model = structuredClone(base.model);
    model.debts[7].balanceUnknown = true;
    const lab = labFromModel(model);
    const snap = assemble(lab.tables);
    expect(snap.debts[7].balanceCents).toBeNull();
    expect(openTotals(snap)).toMatchObject({
      receivableCents: null,
      netCents: null,
    });
    expect(lab.oracle.open.receivableCents).toBeNull();
    expect(reconcile(snap, lab.oracle)).toEqual([]);
    // Um zero explícito no lugar do desconhecido é discrepância detectável.
    const zeroed = structuredClone(lab.tables);
    cell(zeroed, "debts", "balanceCents", () => 0, 8);
    expect(reconcile(assemble(zeroed), lab.oracle).join()).toContain("open");
  });
});

describe("mutações detectáveis pela conciliação (#164)", () => {
  const lab = generateLab("complete", { seed: 1 });
  const mutations: [string, (t: LabCase["tables"]) => void, RegExp][] = [
    [
      "saldo da dívida +1 centavo",
      (t) => cell(t, "debts", "balanceCents", plus(0.01)),
      /open|person|group|monthly/,
    ],
    [
      "recebido da dívida alterado",
      (t) => cell(t, "debts", "receivedCents", plus(0.01)),
      /person/,
    ],
    [
      "previsto histórico da parcela",
      (t) => cell(t, "installments", "historicalExpectedCents", plus(0.01)),
      /monthly/,
    ],
    [
      "saldo ativo da parcela",
      (t) => cell(t, "installments", "balanceCents", plus(0.01)),
      /monthly/,
    ],
    [
      "data do recebimento em outro mês",
      (t) => cell(t, "receipts", "date", plus(60)),
      /monthly|basis/,
    ],
    [
      "valor do recebimento",
      (t) => cell(t, "receipts", "amountCents", plus(0.01)),
      /receipts|monthly/,
    ],
    [
      "base do mês do recebimento",
      (t) => cell(t, "receipts", "monthBasis", () => "Sem referência"),
      /receipts.basis/,
    ],
    [
      "saldo da conta a pagar",
      (t) => cell(t, "payables", "balanceCents", plus(0.01)),
      /open/,
    ],
    [
      "valor pago",
      (t) => cell(t, "payments", "amountCents", plus(0.01)),
      /payments.total/,
    ],
    [
      "base do mês do pagamento",
      (t) => cell(t, "payments", "monthBasis", () => "Data real", 3),
      /payments.basis/,
    ],
    [
      "saldo do grupo",
      (t) => cell(t, "debtGroups", "balanceCents", plus(0.01)),
      /group/,
    ],
    [
      "saldo do participante",
      (t) => cell(t, "participants", "balanceCents", plus(0.01)),
      /unavailable|balances/,
    ],
    [
      "parte do rateio",
      (t) => cell(t, "splits", "shareCents", plus(0.01)),
      /unavailable|split|shares/,
    ],
    [
      "total do evento",
      (t) => cell(t, "events", "totalCents", plus(0.01)),
      /event/,
    ],
    [
      "valor pago do acerto",
      (t) => cell(t, "settlements", "paidCents", plus(0.01), 1),
      /settlement/,
    ],
    [
      "recebimento duplicado",
      (t) => {
        const sheet = contractFor("receipts").name;
        const copy = [...t[sheet][1]];
        copy[0] = "REC-DUPLICADO";
        t[sheet].push(copy);
      },
      /receipts.total|monthly|basis/,
    ],
    [
      "dívida removida",
      (t) => t["Dívidas"].splice(2, 1),
      /open|person|unavailable/,
    ],
    [
      "saldo desconhecido virou zero",
      (t) => cell(t, "debts", "balanceCents", () => 0),
      /open|person/,
    ],
  ];
  it("a base sem mutação concilia", () =>
    expect(reconcile(assemble(lab.tables), lab.oracle)).toEqual([]));
  for (const [name, mutate, expected] of mutations)
    it(`detecta: ${name}`, () => {
      const tables = structuredClone(lab.tables);
      mutate(tables);
      const found = reconcile(assemble(tables), lab.oracle);
      expect(found.length, name).toBeGreaterThan(0);
      expect(found.join("\n"), name).toMatch(expected);
    });
  it("o oráculo não é alimentado pelas linhas: alterar tabelas não muda o esperado", () => {
    const tables = structuredClone(lab.tables);
    cell(tables, "debts", "balanceCents", plus(5));
    expect(generateLab("complete", { seed: 1 }).oracle).toEqual(lab.oracle);
  });
});
