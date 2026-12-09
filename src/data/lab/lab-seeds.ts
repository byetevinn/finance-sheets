import { READ_LIMITS } from "../sheets/read-sheet-values";
import { BASE_DATE, monthOf, pad, type LabModel } from "./lab-model";
import { oracleOf, type LabOracle } from "./lab-oracle";
import { render } from "./lab-render";
import type { LabTables } from "./lab-model";
export type { LabTables } from "./lab-model";

/**
 * Gerador determinístico de cenários sintéticos (#163): mesmo cenário + seed => mesmas tabelas.
 * Valores em centavos no modelo; planilha recebe reais com 2 casas. Sem dados reais, sem Google.
 */
export type LabScenario = "empty" | "basic" | "complete" | "limits" | "volume";
export type LabCase = {
  scenario: LabScenario;
  seed: number;
  model: LabModel;
  tables: LabTables;
  oracle: LabOracle;
};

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

export function generateLab(
  scenario: LabScenario,
  options: { seed?: number; volume?: number } = {},
): LabCase {
  const seed = options.seed ?? 1;
  const volume = options.volume ?? 2000;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("invalid_seed");
  // Cada dívida pode gerar até três recebimentos, além do cabeçalho.
  if (
    !Number.isSafeInteger(volume) ||
    volume < 1 ||
    volume > Math.floor((READ_LIMITS.rows - 1) / 3)
  )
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
  const tables = render(model);
  let cells = 0;
  for (const rows of Object.values(tables)) {
    const columns = Math.max(0, ...rows.map((row) => row.length));
    if (rows.length > READ_LIMITS.rows || columns > READ_LIMITS.columns)
      throw new Error("volume_exceeds_read_limits");
    cells += rows.length * columns;
  }
  if (
    cells > READ_LIMITS.cells ||
    new TextEncoder().encode(JSON.stringify(tables)).length > READ_LIMITS.bytes
  )
    throw new Error("volume_exceeds_read_limits");
  return {
    scenario,
    seed,
    model,
    tables,
    oracle: oracleOf(model),
  };
}
