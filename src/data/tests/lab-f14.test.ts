import { describe, expect, it } from "vitest";
import { buildRow } from "../lab/lab-model";
import { render } from "../lab/lab-render";
import { validateModel } from "../lab/lab-model-validate";
import { sheetSchemas } from "../sheets/schema";
import { generateLab } from "../lab/lab-seeds";
import { oracleOf } from "../lab/lab-oracle";

const complete = () => generateLab("complete", { seed: 1 }).model;
describe("F14: previsão histórica de plano substituído (Parcelas!S)", () => {
  it("retém MIN(previsto, recebido) e não duplica a previsão renegociada", () => {
    const model = complete();
    const d3 = model.debts.find((d) => d.id === "DIV-003")!;
    const old = d3.installments[0];
    const received = d3.receipts
      .filter((r) => r.installmentId === old.id)
      .reduce((s, r) => s + r.cents, 0);
    expect(old.active).toBe(false);
    expect(old.historicalCents).toBe(Math.min(old.expectedCents, received));
    expect(old.historicalCents).toBeLessThan(old.expectedCents);
  });
  it("versão ativa mantém o previsto; substituída com recebimento maior usa o previsto", () => {
    const model = complete();
    const d3 = model.debts.find((d) => d.id === "DIV-003")!;
    d3.installments[0].historicalCents = d3.installments[0].expectedCents;
    expect(() => validateModel(model)).toThrow(/historical_replaced/);
    const d1 = model.debts[0];
    expect(d1.installments[0].active).toBe(true);
    expect(d1.installments[0].historicalCents).toBe(
      d1.installments[0].expectedCents,
    );
    const over = complete();
    const inst = over.debts.find((d) => d.id === "DIV-003")!;
    inst.installments[0].expectedCents = 100;
    inst.installments[0].historicalCents = 100;
    expect(() => validateModel(over)).not.toThrow();
  });
  it("o mês do plano substituído soma só o histórico retido", () => {
    const base = complete();
    const before = oracleOf(base);
    const model = complete();
    const inst = model.debts.find((d) => d.id === "DIV-003")!.installments[0];
    const delta = inst.expectedCents - inst.historicalCents;
    inst.historicalCents = inst.expectedCents;
    const dup = oracleOf(model);
    const month = Object.keys(before.monthly).find(
      (m) => dup.monthly[m].forecastCents - before.monthly[m].forecastCents,
    )!;
    expect(
      dup.monthly[month].forecastCents - before.monthly[month].forecastCents,
    ).toBe(delta);
  });
});

describe("F14: acerto agrega transferências e pagamentos vinculados (Acertos!J)", () => {
  it("pagamento da conta vinculada (1000) + transferência filha (1000), cancelada excluída", () => {
    const model = complete();
    const oracle = oracleOf(model);
    expect(oracle.settlements["ACE-001"]).toEqual({
      paidCents: 2000,
      balanceCents: 500,
    });
    const paid = model.payables.find((p) => p.settlementId === "ACE-001")!;
    expect(paid.payments.map((p) => p.cents)).toEqual([1000]);
    expect(paid.originalCents).toBe(2500);
  });
  it("saldos do evento somam zero e os dois participantes refletem as duas movimentações", () => {
    const model = complete();
    const { balanceByPerson } = oracleOf(model).events["EVE-001"];
    expect(Object.values(balanceByPerson).reduce((a, b) => a + b, 0)).toBe(0);
    model.payables.find((p) => p.settlementId === "ACE-001")!.payments = [];
    const without = oracleOf(model).events["EVE-001"].balanceByPerson;
    expect(balanceByPerson["PES-002"] - without["PES-002"]).toBe(1000);
    expect(balanceByPerson["PES-003"] - without["PES-003"]).toBe(-1000);
  });
  it("acerto cancelado não conta pagamento vinculado; transferência sem pai conta uma vez", () => {
    const model = complete();
    const parent = model.settlements.find((s) => s.id === "ACE-001")!;
    parent.status = "Cancelado";
    const cancelled = oracleOf(model).events["EVE-001"].balanceByPerson;
    model.settlements.find((s) => s.id === "ACE-002")!.parentId = null;
    model.settlements.find((s) => s.id === "ACE-002")!.status = "Cancelado";
    const orphan = oracleOf(model).events["EVE-001"].balanceByPerson;
    expect(orphan["PES-002"] - cancelled["PES-002"]).toBe(-1000);
  });
  it("renderizador e oráculo concordam em pago/saldo e nos participantes", () => {
    const model = complete();
    const oracle = oracleOf(model);
    const tables = render(model);
    const probe = (key: Parameters<typeof buildRow>[0], property: string) =>
      buildRow(key, { [property]: "x" }).indexOf("x");
    const name = (key: string) => sheetSchemas.find((x) => x.key === key)!.name;
    const row = tables[name("settlements")].find((r) => r[0] === "ACE-001")!;
    expect(row[probe("settlements", "paidCents")]).toBe(20);
    expect(row[probe("settlements", "balanceCents")]).toBe(5);
    expect(oracle.settlements["ACE-001"].paidCents).toBe(2000);
    const part = tables[name("participants")].find(
      (r) => r[probe("participants", "personId")] === "PES-002",
    )!;
    expect(part[probe("participants", "transferredCents")]).toBe(20);
  });
});
