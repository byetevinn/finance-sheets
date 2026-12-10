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

const name = (key: string) => sheetSchemas.find((x) => x.key === key)!.name;
const col = (key: Parameters<typeof buildRow>[0], property: string) =>
  buildRow(key, { [property]: "x" }).indexOf("x");
const rowsOf = (model: ReturnType<typeof complete>, key: string) =>
  render(model)[name(key)].slice(1);
const settlementRows = (model: ReturnType<typeof complete>) =>
  Object.fromEntries(
    rowsOf(model, "settlements").map((r) => [
      r[0] as string,
      {
        j: Math.round(Number(r[col("settlements", "paidCents")]) * 100),
        k: Math.round(Number(r[col("settlements", "balanceCents")]) * 100),
      },
    ]),
  );
const participantRows = (model: ReturnType<typeof complete>) =>
  Object.fromEntries(
    rowsOf(model, "participants")
      .filter((r) => String(r[0]).includes("EVE-001"))
      .map((r) => [
        r[col("participants", "personId")] as string,
        {
          transferred: Math.round(
            Number(r[col("participants", "transferredCents")]) * 100,
          ),
          received: Math.round(
            Number(r[col("participants", "receivedCents")]) * 100,
          ),
        },
      ]),
  );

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
  it("pai cancelado com filha ativa não gera movimento nem pagamento vinculado", () => {
    const model = complete();
    const before = oracleOf(model).events["EVE-001"].balanceByPerson;
    model.settlements.find((s) => s.id === "ACE-001")!.status = "Cancelado";
    const after = oracleOf(model);
    expect(after.settlements["ACE-001"]).toEqual({
      paidCents: 0,
      balanceCents: 0,
    });
    expect(
      before["PES-002"] - after.events["EVE-001"].balanceByPerson["PES-002"],
    ).toBe(2000);
    const rows = settlementRows(model);
    for (const id of ["ACE-001", "ACE-002", "ACE-003"])
      expect([rows[id].j, rows[id].k]).toEqual([0, 0]);
    const parts = participantRows(model);
    expect(parts["PES-002"].transferred).toBe(0);
    expect(parts["PES-003"].received).toBe(0);
  });
  it("pagamento de 600 e filha de 1000 (montantes distintos): pai J=1600/K=900, filha J/K=0", () => {
    const model = complete();
    model.payables.find((p) => p.settlementId === "ACE-001")!.payments = [
      { id: "PAG-X", cents: 600, date: null },
    ];
    expect(oracleOf(model).settlements["ACE-001"]).toEqual({
      paidCents: 1600,
      balanceCents: 900,
    });
    const rows = settlementRows(model);
    expect([rows["ACE-001"].j, rows["ACE-001"].k]).toEqual([1600, 900]);
    expect([rows["ACE-002"].j, rows["ACE-002"].k]).toEqual([0, 0]);
    expect([rows["ACE-003"].j, rows["ACE-003"].k]).toEqual([0, 0]);
    const bal = oracleOf(model).events["EVE-001"].balanceByPerson;
    expect(Object.values(bal).reduce((a, b) => a + b, 0)).toBe(0);
    expect(participantRows(model)["PES-002"].transferred).toBe(1600);
  });
  it("transferência avulsa ativa: J=E, K=0, conta uma vez; avulsa cancelada J/K zero", () => {
    const model = complete();
    const loose = model.settlements.find((s) => s.id === "ACE-002")!;
    loose.parentId = null;
    expect(oracleOf(model).settlements["ACE-001"].paidCents).toBe(1000);
    let rows = settlementRows(model);
    expect([rows["ACE-002"].j, rows["ACE-002"].k]).toEqual([1000, 0]);
    expect(participantRows(model)["PES-002"].transferred).toBe(2000);
    loose.status = "Cancelado";
    rows = settlementRows(model);
    expect([rows["ACE-002"].j, rows["ACE-002"].k]).toEqual([0, 0]);
    expect(participantRows(model)["PES-002"].transferred).toBe(1000);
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
