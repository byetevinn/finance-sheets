import {
  debt,
  event,
  expense,
  payable,
  people,
  type Rand,
} from "./lab-model-kit";
import { emptyModel, FUTURE, PAST, type LabModel } from "./lab-model";

/** Cenário completo (#163): relações, acordos/versões, parcelas, histórico, acertos, estornos, FX. */
export function complete(rand: Rand): LabModel {
  const model = emptyModel();
  model.people = people(6);
  const amount = () => rand.int(20000, 500000);
  const d1 = debt(1, "PES-001", amount(), PAST + 10, []);
  d1.receipts = [
    {
      id: "REC-001-1",
      installmentId: "PAR-001-1",
      cents: rand.int(1000, 9000),
      date: PAST + 20,
    },
  ];
  const d2 = debt(2, "PES-001", amount(), FUTURE + 30, [
    { cents: rand.int(1000, 9000), date: null },
  ]);
  d1.groupId = d2.groupId = "GRP-001";
  // Renegociação (versões): v1 substituída com recebimento parcial; v2 ativa com o saldo nominal.
  const d3 = debt(3, "PES-002", amount(), PAST + 20, [
    { cents: rand.int(1000, 9000), date: PAST + 25 },
  ]);
  d3.adjustmentCents = rand.int(1000, 9000);
  const received3 = d3.receipts[0].cents;
  d3.installments[0].active = false;
  // Plano substituído retém na previsão histórica só o menor entre previsto e recebido (Parcelas!S).
  d3.installments[0].historicalCents = Math.min(
    d3.installments[0].expectedCents,
    received3,
  );
  const remaining = d3.originalCents + d3.adjustmentCents - received3;
  d3.installments.push({
    id: "PAR-003-2",
    version: 2,
    number: 1,
    dueDate: FUTURE + 10,
    expectedCents: remaining,
    historicalCents: remaining,
    active: true,
  });
  // Sem prazo: vencimento desconhecido; um recebimento com data e outro sem data nem competência.
  const d4 = debt(4, "PES-003", amount(), null, [
    { cents: rand.int(1000, 9000), date: PAST + 40 },
    { cents: rand.int(100, 900), date: null },
  ]);
  // Recebimentos sem parcela: data real e sem referência alguma.
  const d5 = debt(
    5,
    "PES-003",
    amount(),
    PAST + 50,
    [
      { cents: rand.int(1000, 9000), date: PAST + 55 },
      { cents: rand.int(100, 900), date: null },
    ],
    false,
  );
  const d6 = debt(6, "PES-004", 150000, PAST + 60, [
    { cents: 150000, date: PAST + 61 },
  ]);
  // Data real em mês diferente do vencimento (competência da data, não do vencimento).
  const d7 = debt(7, "PES-004", amount(), PAST + 10, [
    { cents: rand.int(1000, 9000), date: PAST + 200 },
  ]);
  const d8 = debt(8, "PES-005", amount(), FUTURE + 60, []);
  model.debts = [d1, d2, d3, d4, d5, d6, d7, d8];
  model.groups = [
    { id: "GRP-001", personId: "PES-001", agreementId: "ACD-001" },
  ];
  model.agreements = [
    {
      id: "ACD-000",
      obligationId: "GRP-001",
      scope: "Grupo",
      version: 1,
      active: false,
    },
    {
      id: "ACD-001",
      obligationId: "GRP-001",
      scope: "Grupo",
      version: 2,
      active: true,
    },
    {
      id: "ACD-002",
      obligationId: "DIV-003",
      scope: "Dívida",
      version: 2,
      active: true,
    },
  ];
  model.history = [
    {
      id: "EVT-001",
      debtId: "DIV-001",
      kind: "Criação",
      groupId: "GRP-001",
      principalAdjustmentCents: 0,
    },
    {
      id: "EVT-002",
      debtId: "DIV-003",
      kind: "Renegociação",
      groupId: null,
      principalAdjustmentCents: d3.adjustmentCents,
    },
  ];
  const e1 = event(1, ["PES-002", "PES-001", "PES-003"], (e) => {
    const base = expense("DES-001-1", e, 0, rand.int(10000, 90000));
    return [
      base,
      // Moeda estrangeira: valor original com .5 e câmbio escolhido para o produto ser exato.
      (() => {
        const usd = rand.int(2, 200) / 2 + 0.5;
        const rate = [4, 5, 5.5][rand.int(0, 2)];
        const cents = Math.round(usd * rate * 100);
        return expense("DES-001-2", e, 1, cents, {
          currency: "USD",
          originalAmount: usd,
          exchangeRate: rate,
        });
      })(),
      // Estorno parcial da primeira despesa: negativo, partes negativas.
      expense("DES-001-3", e, 0, -Math.floor(base.cents / 3), {
        kind: "Estorno",
        reversesId: base.id,
        // Despesas!J aplica o sinal do estorno: o valor original é a magnitude positiva.
        originalAmount: Math.floor(base.cents / 3) / 100,
      }),
    ];
  });
  const e2 = event(2, ["PES-001", "PES-002", "PES-003", "PES-004"], (e) => [
    expense("DES-002-1", e, 3, 10001),
  ]);
  model.events = [e1, e2];
  model.settlements = [
    {
      id: "ACE-001",
      eventId: "EVE-001",
      debtorId: "PES-002",
      creditorId: "PES-003",
      cents: 2500,
      kind: "Definido",
      parentId: null,
      status: "Ativo",
    },
    {
      id: "ACE-002",
      eventId: "EVE-001",
      debtorId: "PES-002",
      creditorId: "PES-003",
      cents: 1000,
      kind: "Transferência",
      parentId: "ACE-001",
      status: "Ativo",
    },
    {
      id: "ACE-003",
      eventId: "EVE-001",
      debtorId: "PES-002",
      creditorId: "PES-003",
      cents: 700,
      kind: "Transferência",
      parentId: "ACE-001",
      status: "Cancelado",
    },
  ];
  model.payables = [
    payable(1, "PES-002", rand.int(5000, 200000), PAST + 60, [
      { cents: rand.int(100, 4000), date: PAST + 70 },
    ]),
    payable(2, "PES-003", rand.int(5000, 200000), null, [
      { cents: rand.int(100, 4000), date: null },
    ]),
    payable(3, "PES-004", rand.int(5000, 200000), FUTURE + 5, [
      { cents: rand.int(100, 4000), date: null },
    ]),
    {
      ...payable(4, "PES-003", 2500, PAST + 80, [
        { cents: 1000, date: PAST + 85 },
      ]),
      eventId: "EVE-001",
      settlementId: "ACE-001",
    },
  ];
  return model;
}
