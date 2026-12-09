import { sheetSchemas } from "../sheets/schema";
import { READ_LIMITS } from "../sheets/read-sheet-values";
import { buildRow, equalSplit, reais, type LabModel } from "./lab-model";
import { oracleOf, type LabOracle } from "./lab-oracle";

/**
 * Gerador determinístico de cenários sintéticos (#163): mesmo cenário + seed => mesmas tabelas.
 * Valores em centavos no modelo; planilha recebe reais com 2 casas. Sem dados reais, sem Google.
 */
export type LabScenario = "empty" | "basic" | "complete" | "limits" | "volume";
export type LabTables = Record<string, unknown[][]>;
export type LabCase = {
  scenario: LabScenario;
  seed: number;
  model: LabModel;
  tables: LabTables;
  oracle: LabOracle;
};

const BASE_DATE = 46023; // 2026-01-01 (serial do Sheets)

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pad = (n: number) => String(n).padStart(3, "0");
const monthOf = (serial: number) =>
  new Date(Date.UTC(1899, 11, 30) + serial * 86400000)
    .toISOString()
    .slice(0, 7);

function buildModel(
  scenario: LabScenario,
  seed: number,
  volume: number,
): LabModel {
  const rand = mulberry32(seed);
  const int = (min: number, max: number) =>
    min + Math.floor(rand() * (max - min + 1));
  const peopleCount = scenario === "volume" ? 50 : scenario === "basic" ? 3 : 6;
  const people = Array.from({ length: peopleCount }, (_, i) => ({
    id: `PES-${pad(i + 1)}`,
    name: scenario === "limits" && i === 1 ? null : `Pessoa fictícia ${i + 1}`,
  }));
  const debtCount =
    scenario === "volume" ? volume : scenario === "basic" ? 3 : 8;
  const debts = Array.from({ length: debtCount }, (_, i) => {
    const original =
      scenario === "limits"
        ? [1, 100, 99999999999, 1000, 333][i % 5]
        : int(1000, 500000);
    const parts = scenario === "limits" ? 2 : int(0, 3);
    const receipts = Array.from({ length: parts }, (_, j) => {
      const cents = Math.floor(original / (parts + 1));
      const date =
        scenario === "limits" && j === 0 ? null : BASE_DATE + int(0, 300);
      return {
        id: `REC-${pad(i + 1)}-${j + 1}`,
        cents,
        date,
        month: monthOf(date ?? BASE_DATE + 40),
      };
    }).filter((item) => item.cents > 0);
    return {
      id: `DIV-${pad(i + 1)}`,
      personId: people[i % people.length].id,
      originalCents: original,
      receipts,
      groupId: null as string | null,
    };
  });
  const payables = Array.from(
    { length: scenario === "volume" ? Math.floor(volume / 2) : 3 },
    (_, i) => {
      const original = int(5000, 200000);
      return {
        id: `CTA-${pad(i + 1)}`,
        creditorId: people[(i + 1) % people.length].id,
        originalCents: original,
        payments:
          i % 2
            ? []
            : [
                {
                  id: `PAG-${pad(i + 1)}`,
                  cents: Math.floor(original / 2),
                  date: BASE_DATE + int(0, 200),
                },
              ],
      };
    },
  );
  const eventCount = scenario === "basic" ? 1 : 2;
  const events = Array.from({ length: eventCount }, (_, i) => {
    const members = people
      .slice(
        0,
        scenario === "limits" && i === 1 ? Math.min(11, people.length) : 3,
      )
      .map((p) => p.id);
    const expenses = Array.from({ length: 2 }, (_, j) => ({
      id: `DES-${i + 1}-${j + 1}`,
      payerId: members[j % members.length],
      cents: scenario === "limits" ? 10001 + j : int(1000, 90000),
    }));
    return {
      id: `EVE-${pad(i + 1)}`,
      ownerId: members[0],
      participantIds: members,
      expenses,
    };
  });
  const complete = scenario === "complete" || scenario === "limits";
  if (complete) debts.slice(0, 2).forEach((debt) => (debt.groupId = "GRP-001"));
  const settlement =
    complete && events[0].participantIds.length >= 3
      ? {
          id: "ACE-001",
          eventId: events[0].id,
          debtorId: events[0].participantIds[1],
          creditorId: events[0].participantIds[2],
          cents: 2500,
        }
      : null;
  return {
    people,
    debts,
    payables,
    events,
    group: complete
      ? { id: "GRP-001", personId: debts[0].personId, agreementId: "ACD-001" }
      : null,
    settlement,
  };
}
// Grupo exige as dívidas do mesmo devedor: reatribui as duas primeiras ao titular do grupo.
function normalizeGroup(model: LabModel) {
  if (!model.group) return;
  model.debts
    .filter((d) => d.groupId)
    .forEach((d) => (d.personId = model.group!.personId));
}

function render(model: LabModel): LabTables {
  const tables: LabTables = {};
  const put = (key: Parameters<typeof buildRow>[0], rows: unknown[][]) => {
    const schema = sheetSchemas.find((item) => item.key === key)!;
    tables[schema.name] = [[...schema.headers], ...rows];
  };
  const all = sheetSchemas.map((s) => s.key);
  all.forEach((key) => put(key, []));
  put(
    "people",
    model.people.map((p) =>
      buildRow("people", { id: p.id, name: p.name ?? "" }),
    ),
  );
  put(
    "debts",
    model.debts.map((d) => {
      const received = d.receipts.reduce((s, r) => s + r.cents, 0);
      const balance = d.originalCents - received;
      return buildRow("debts", {
        id: d.id,
        personId: d.personId,
        description: "Dívida fictícia",
        originDate: BASE_DATE,
        originalCents: reais(d.originalCents),
        adjustmentCents: 0,
        receivedCents: reais(received),
        balanceCents: reais(balance),
        scheduledCents: reais(balance),
        undatedCents: 0,
        overdueCents: 0,
        status: balance ? "Em aberto" : "Quitada",
        groupId: d.groupId ?? "",
      });
    }),
  );
  put(
    "installments",
    model.debts.map((d, i) => {
      const received = d.receipts.reduce((s, r) => s + r.cents, 0);
      return buildRow("installments", {
        id: `PAR-${pad(i + 1)}`,
        debtId: d.id,
        personId: d.personId,
        version: 1,
        number: 1,
        dueDate: BASE_DATE + 30,
        expectedCents: reais(d.originalCents),
        planState: "Ativo",
        receivedCents: reais(received),
        balanceCents: reais(d.originalCents - received),
        status: "Em aberto",
        datePrecision: "Exata",
        groupId: d.groupId ?? "",
      });
    }),
  );
  put(
    "receipts",
    model.debts.flatMap((d, i) =>
      d.receipts.map((r) =>
        buildRow("receipts", {
          id: r.id,
          debtId: d.id,
          installmentId: `PAR-${pad(i + 1)}`,
          personId: d.personId,
          date: r.date ?? "",
          amountCents: reais(r.cents),
          method: "Pix",
          referenceMonth: r.month,
          monthBasis: r.date === null ? "Competência da parcela" : "Data real",
        }),
      ),
    ),
  );
  put(
    "payables",
    model.payables.map((p) => {
      const paid = p.payments.reduce((s, x) => s + x.cents, 0);
      return buildRow("payables", {
        id: p.id,
        creditorId: p.creditorId,
        description: "Conta fictícia",
        dueDate: BASE_DATE + 60,
        originalCents: reais(p.originalCents),
        adjustmentCents: 0,
        paidCents: reais(paid),
        balanceCents: reais(p.originalCents - paid),
        status: "Em aberto",
        datePrecision: "Exata",
      });
    }),
  );
  put(
    "payments",
    model.payables.flatMap((p) =>
      p.payments.map((x) =>
        buildRow("payments", {
          id: x.id,
          payableId: p.id,
          personId: p.creditorId,
          date: x.date,
          amountCents: reais(x.cents),
          method: "Pix",
          referenceMonth: monthOf(x.date),
          monthBasis: "Data real",
        }),
      ),
    ),
  );
  put(
    "events",
    model.events.map((e) =>
      buildRow("events", {
        id: e.id,
        name: "Evento fictício",
        status: "Aberto",
        ownerId: e.ownerId,
        totalCents: reais(e.expenses.reduce((s, x) => s + x.cents, 0)),
      }),
    ),
  );
  const oracle = oracleOf(model);
  put(
    "participants",
    model.events.flatMap((e) =>
      e.participantIds.map((id) =>
        buildRow("participants", {
          id: `${e.id}-${id}`,
          eventId: e.id,
          personId: id,
          weight: 1,
          advancedCents: reais(
            e.expenses
              .filter((x) => x.payerId === id)
              .reduce((s, x) => s + x.cents, 0),
          ),
          shareCents: reais(oracle.events[e.id].shareByPerson[id]),
          transferredCents: 0,
          receivedCents: 0,
          balanceCents: reais(oracle.events[e.id].balanceByPerson[id]),
        }),
      ),
    ),
  );
  put(
    "expenses",
    model.events.flatMap((e) =>
      e.expenses.map((x) =>
        buildRow("expenses", {
          id: x.id,
          eventId: e.id,
          description: "Despesa fictícia",
          category: "Alimentação",
          date: BASE_DATE + 10,
          payerId: x.payerId,
          currency: "BRL",
          originalAmount: reais(x.cents),
          exchangeRate: 1,
          amountCents: reais(x.cents),
          installmentCount: 1,
          kind: "Despesa",
        }),
      ),
    ),
  );
  put(
    "splits",
    model.events.flatMap((e) =>
      e.expenses.flatMap((x) =>
        equalSplit(x.cents, e.participantIds).map((share, i) =>
          buildRow("splits", {
            id: `RAT-${x.id}-${i + 1}`,
            expenseId: x.id,
            personId: e.participantIds[i],
            mode: "Igual",
            weightOrValue: 1,
            eventId: e.id,
            shareCents: reais(share),
          }),
        ),
      ),
    ),
  );
  if (model.group) {
    put("debtGroups", [
      buildRow("debtGroups", {
        id: model.group.id,
        personId: model.group.personId,
        name: "Grupo fictício",
        kind: "Negociação",
        activeAgreementId: model.group.agreementId,
        originalCents: 0,
        receivedCents: 0,
        balanceCents: 0,
        overdueCents: 0,
        undatedCents: 0,
        scheduledCents: 0,
      }),
    ]);
    put("agreements", [
      buildRow("agreements", {
        id: model.group.agreementId,
        obligationId: model.group.id,
        version: 1,
        modality: "Flexível",
        status: "Ativo",
        startDate: BASE_DATE,
        datePrecision: "Exata",
        scope: "Grupo",
      }),
    ]);
    put("history", [
      buildRow("history", {
        id: "EVT-001",
        debtId: model.debts[0].id,
        kind: "Criação",
        groupId: model.group.id,
      }),
    ]);
  }
  if (model.settlement) {
    const s = model.settlement;
    put("settlements", [
      buildRow("settlements", {
        id: s.id,
        eventId: s.eventId,
        debtorId: s.debtorId,
        creditorId: s.creditorId,
        amountCents: reais(s.cents),
        kind: "Definido",
        status: "Ativo",
        date: BASE_DATE,
      }),
    ]);
  }
  return tables;
}

export function generateLab(
  scenario: LabScenario,
  options: { seed?: number; volume?: number } = {},
): LabCase {
  const seed = options.seed ?? 1;
  const volume = options.volume ?? 2000;
  if (scenario === "volume" && (volume < 1 || volume + 1 > READ_LIMITS.rows))
    throw new Error("volume_exceeds_read_limits");
  const model: LabModel =
    scenario === "empty"
      ? {
          people: [],
          debts: [],
          payables: [],
          events: [],
          group: null,
          settlement: null,
        }
      : buildModel(scenario, seed, volume);
  normalizeGroup(model);
  return {
    scenario,
    seed,
    model,
    tables: render(model),
    oracle: oracleOf(model),
  };
}
