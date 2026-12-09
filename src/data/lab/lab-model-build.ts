import { complete } from "./lab-model-complete";
import { emptyModel, FUTURE, pad, PAST, type LabModel } from "./lab-model";
import {
  debt,
  event,
  expense,
  mulberry32,
  payable,
  people,
  type Rand,
} from "./lab-model-kit";

/**
 * Construtores determinísticos de cenário (#163). Mesmo (cenário, seed, volume) => mesmo modelo.
 * A distribuição de centavos de rateios é regra DO GERADOR (valores explícitos do cenário), não
 * do app nem do Google; o oráculo só confere conservação e proximidade do rateio ideal.
 */
export type LabScenario = "empty" | "basic" | "complete" | "limits" | "volume";
/** Cota máxima por dívida no cenário de volume: base dos limites #81 (lab-limits.ts). */
export const VOLUME_RECEIPTS_PER_DEBT = 2;
export const VOLUME_PEOPLE = 50;

function basic(rand: Rand): LabModel {
  const model = emptyModel();
  model.people = people(3);
  model.debts = [1, 2, 3].map((n) =>
    debt(
      n,
      `PES-${pad(n)}`,
      rand.int(1000, 500000),
      PAST + 30 * n,
      n === 1 ? [] : [{ cents: rand.int(100, 900), date: PAST + 30 * n + 5 }],
    ),
  );
  model.payables = [1, 2].map((n) =>
    payable(
      n,
      `PES-${pad(n + 1)}`,
      rand.int(5000, 200000),
      PAST + 90,
      n === 1 ? [{ cents: rand.int(100, 4000), date: PAST + 100 }] : [],
    ),
  );
  model.events = [
    event(1, ["PES-001", "PES-002", "PES-003"], (e) => [
      expense("DES-001-1", e, 0, rand.int(1000, 90000)),
      expense("DES-001-2", e, 1, rand.int(1000, 90000)),
    ]),
  ];
  return model;
}

function limits(): LabModel {
  const model = emptyModel();
  model.people = people(12, 1);
  const originals = [1, 100, 999999999, 1000, 333];
  model.debts = originals.map((cents, i) =>
    debt(
      i + 1,
      model.people[i % 6].id,
      cents,
      i % 2 ? FUTURE + i : PAST + i,
      [
        { cents: Math.floor(cents / 3), date: i === 1 ? null : PAST + i + 5 },
        { cents: 1, date: PAST + i + 9 },
      ].filter((r) => r.cents > 0 && r.cents <= cents),
    ),
  );
  const ids = model.people.map((p) => p.id);
  model.events = [
    event(1, ids.slice(0, 3), (e) => [
      expense("DES-001-1", e, 0, 10001),
      expense("DES-001-2", e, 1, 1),
    ]),
    event(2, ids.slice(0, 11), (e) => [
      expense("DES-002-1", e, 0, 3),
      expense("DES-002-2", e, 10, 10001),
    ]),
  ];
  model.payables = [
    payable(1, ids[2], 999999999, FUTURE, [{ cents: 1, date: PAST }]),
  ];
  return model;
}

function volume(rand: Rand, count: number): LabModel {
  const model = emptyModel();
  model.people = people(VOLUME_PEOPLE);
  model.debts = Array.from({ length: count }, (_, i) => {
    const parts = rand.int(0, VOLUME_RECEIPTS_PER_DEBT);
    return debt(
      i + 1,
      model.people[i % VOLUME_PEOPLE].id,
      rand.int(1000, 500000),
      PAST + (i % 300),
      Array.from({ length: parts }, (_, j) => ({
        cents: rand.int(1, 900),
        date: PAST + (i % 300) + j,
      })),
    );
  });
  model.payables = Array.from({ length: Math.floor(count / 2) }, (_, i) =>
    payable(
      i + 1,
      model.people[(i + 1) % VOLUME_PEOPLE].id,
      rand.int(5000, 200000),
      PAST + 60,
      i % 2 ? [] : [{ cents: rand.int(100, 4000), date: PAST + 70 }],
    ),
  );
  const ids = model.people.slice(0, 3).map((p) => p.id);
  model.events = [
    event(1, ids, (e) => [expense("DES-001-1", e, 0, rand.int(1000, 90000))]),
  ];
  return model;
}

export function buildModel(
  scenario: LabScenario,
  seed: number,
  count: number,
): LabModel {
  const state = mulberry32(seed);
  const rand: Rand = {
    int: (min, max) => min + Math.floor(state() * (max - min + 1)),
  };
  switch (scenario) {
    case "empty":
      return emptyModel();
    case "basic":
      return basic(rand);
    case "complete":
      return complete(rand);
    case "limits":
      return limits();
    case "volume":
      return volume(rand, count);
  }
}
