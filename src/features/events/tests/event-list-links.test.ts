import { describe, expect, it } from "vitest";
import { debt, payable } from "../../../shared/session/demo-builders";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  buildEventList,
  monthSpan,
  NO_EVENT_FILTERS,
  NO_START,
} from "../lib/event-list";
import { originEventId, settlementLink } from "../lib/event-links";
import { buildEventDetail } from "../lib/event-model";
import {
  expenseOptions,
  filterExpenses,
  filteredTotal,
  NO_DATE,
  NO_EXPENSE_FILTERS,
} from "../lib/expense-filter";

const f = (patch: Partial<typeof NO_EVENT_FILTERS>) => ({
  ...NO_EVENT_FILTERS,
  ...patch,
});
const names = (s: SnapshotView, patch: Partial<typeof NO_EVENT_FILTERS>) =>
  buildEventList(s, f(patch)).rows.map((r) => r.event.id);

describe("lista de eventos (#91): busca, status, tipo e período", () => {
  it("sem filtro lista todos; busca por nome/destino/tipo ignora acento e caixa", () => {
    expect(names(demoSnapshot, {}).sort()).toEqual(["ev1", "ev2"]);
    expect(names(demoSnapshot, { query: "VIAGEM" })).toEqual(["ev1"]);
    expect(names(demoSnapshot, { query: "cidade b" })).toEqual(["ev1"]);
    expect(names(demoSnapshot, { query: "dinner" })).toEqual(["ev2"]);
    expect(names(demoSnapshot, { query: "zzz" })).toEqual([]);
  });

  it("status, tipo e período (por sobreposição de datas)", () => {
    expect(names(demoSnapshot, { status: "settled" })).toEqual(["ev2"]);
    expect(names(demoSnapshot, { kind: "trip" })).toEqual(["ev1"]);
    expect(names(demoSnapshot, { period: "2027-01" })).toEqual(["ev1"]);
    expect(names(demoSnapshot, { period: "2026-10" })).toEqual(["ev2"]);
    expect(names(demoSnapshot, { period: "2026-11" })).toEqual([]);
  });

  it("data desconhecida não vira data: só aparece sem filtro ou em 'sem data conhecida'", () => {
    const s: SnapshotView = {
      ...structuredClone(demoSnapshot),
      events: demoSnapshot.events.map((e) =>
        e.id === "ev2" ? { ...e, startDate: null, endDate: null } : e,
      ),
    };
    expect(names(s, {}).sort()).toEqual(["ev1", "ev2"]);
    expect(names(s, { period: NO_START })).toEqual(["ev2"]);
    expect(names(s, { period: "2026-10" })).toEqual([]);
    expect(buildEventList(s, NO_EVENT_FILTERS).hasUndated).toBe(true);
  });

  it("custo do cartão = custo do detalhe; divergência com o total do evento é marcada", () => {
    const row = buildEventList(demoSnapshot, NO_EVENT_FILTERS).rows.find(
      (r) => r.event.id === "ev1",
    )!;
    expect(row.costCents).toBe(
      buildEventDetail(demoSnapshot, "ev1")!.costCents,
    );
    expect(row.participantCount).toBe(12);
    expect(row.costDiverges).toBe(false);
    const ev2 = buildEventList(demoSnapshot, NO_EVENT_FILTERS).rows.find(
      (r) => r.event.id === "ev2",
    )!;
    expect(ev2.costDiverges).toBe(true); // total 400,00 registrado, nenhuma despesa
  });

  it("fonte incompleta: custo desconhecido, nunca soma parcial", () => {
    const s: SnapshotView = {
      ...structuredClone(demoSnapshot),
      availability: {
        unavailable: [],
        incomplete: ["expenses"],
        diagnostics: [],
      },
    };
    for (const r of buildEventList(s, NO_EVENT_FILTERS).rows)
      expect(r.costCents).toBeNull();
    const d = buildEventDetail(s, "ev1")!;
    expect(d.complete).toBe(false);
    expect(filteredTotal(d, d.expenses)).toBeNull();
  });
});

describe("filtros de despesa e rateio comprovado", () => {
  const d = buildEventDetail(demoSnapshot, "ev1")!;

  it("sem filtro o total filtrado é o custo do evento; categorias somam o custo", () => {
    expect(
      filteredTotal(d, filterExpenses(d.expenses, NO_EXPENSE_FILTERS)),
    ).toBe(d.costCents);
    expect(d.categories.reduce((t, c) => t + (c.totalCents ?? 0), 0)).toBe(
      d.costCents,
    );
  });

  it("categoria, pagador, participante (só rateio registrado) e mês", () => {
    const tours = filterExpenses(d.expenses, {
      ...NO_EXPENSE_FILTERS,
      category: "tours",
    });
    expect(filteredTotal(d, tours)).toBe(
      d.categories.find((c) => c.category === "tours")!.totalCents,
    );
    const o = expenseOptions(d);
    const payer = o.payers[0].id;
    expect(
      filterExpenses(d.expenses, {
        ...NO_EXPENSE_FILTERS,
        payerId: payer,
      }).every((r) => r.expense.payerId === payer),
    ).toBe(true);
    const person = o.participants[0].id;
    const withPerson = filterExpenses(d.expenses, {
      ...NO_EXPENSE_FILTERS,
      participantId: person,
    });
    expect(
      withPerson.every((r) => r.split.some((x) => x.personId === person)),
    ).toBe(true);
    expect(
      filterExpenses(d.expenses, { ...NO_EXPENSE_FILTERS, month: NO_DATE })
        .length,
    ).toBe(d.expenses.filter((r) => !r.expense.date).length);
  });

  it("rateio por despesa soma o valor e vem só do que foi registrado", () => {
    for (const r of d.expenses) {
      expect(r.split.length).toBeGreaterThan(0);
      expect(r.split.reduce((t, x) => t + (x.shareCents ?? 0), 0)).toBe(
        r.expense.amountCents,
      );
    }
    const none: SnapshotView = { ...structuredClone(demoSnapshot), splits: [] };
    const bare = buildEventDetail(none, "ev1")!;
    expect(bare.expenses.every((r) => r.split.length === 0)).toBe(true);
    expect(expenseOptions(bare).participants).toEqual([]);
  });
});

describe("vínculos evento ↔ obrigação por ID canônico", () => {
  const s: SnapshotView = {
    ...structuredClone(demoSnapshot),
    settlements: [
      ...demoSnapshot.settlements,
      {
        ...demoSnapshot.settlements[0],
        id: "s-rec",
        debtorId: "p-bruno",
        creditorId: "p-ana",
        obligationId: null,
      },
      {
        ...demoSnapshot.settlements[0],
        id: "s-pay",
        debtorId: "p-ana",
        creditorId: "p-elisa",
        obligationId: "py-ev",
      },
    ],
    debts: [
      ...demoSnapshot.debts,
      debt({
        id: "d-ev",
        personId: "p-bruno",
        eventSettlementId: "s-rec",
        description: "Acerto do evento",
      }),
    ],
    payables: [
      ...demoSnapshot.payables,
      payable({
        id: "py-ev",
        creditorId: "p-elisa",
        description: "Parte do evento",
        eventId: "ev1",
        settlementId: "s-pay",
      }),
    ],
  };

  it("acerto → recebível/a pagar quando a obrigação existe e a pessoa é conhecida", () => {
    const get = (id: string) => s.settlements.find((x) => x.id === id)!;
    expect(settlementLink(s, get("s-rec"))).toEqual({
      to: "receivables",
      personId: "p-bruno",
    });
    expect(settlementLink(s, get("s-pay"))).toEqual({
      to: "payables",
      creditorId: "p-elisa",
    });
    expect(settlementLink(s, get("s1"))).toBeNull(); // sem obrigação comprovada
  });

  it("obrigação → evento de origem, e nada quando o evento não existe", () => {
    expect(originEventId(s, { debtId: "d-ev" })).toBe("ev1");
    expect(originEventId(s, { payableId: "py-ev" })).toBe("ev1");
    expect(originEventId(s, { debtId: "d1" })).toBeNull();
    const gone: SnapshotView = {
      ...s,
      events: s.events.filter((e) => e.id !== "ev1"),
    };
    expect(originEventId(gone, { payableId: "py-ev" })).toBeNull();
  });
});

describe("F07: meses intermediários do filtro", () => {
  it("expande o intervalo comprovado, com virada de ano e sem expansão descontrolada", () => {
    expect(monthSpan("2026-01", "2026-04")).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    expect(monthSpan("2026-11", "2027-02")).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
    expect(monthSpan("2026-05", "2026-05")).toEqual(["2026-05"]);
    expect(monthSpan("2000-01", "2040-01")).toEqual(["2000-01", "2040-01"]);
  });
});

describe("F07/F08: opções de mês e contagens qualificadas", () => {
  const withEvent = () => {
    const s = structuredClone(demoSnapshot) as SnapshotView;
    s.events = [
      {
        ...s.events[0],
        id: "ev-x",
        startDate: "2026-01-01",
        endDate: "2026-04-01",
      },
    ];
    return s;
  };

  it("evento de janeiro a abril oferece fevereiro e março, e o filtro os encontra", () => {
    const s = withEvent();
    const list = buildEventList(s, NO_EVENT_FILTERS);
    expect(list.months).toEqual(["2026-01", "2026-02", "2026-03", "2026-04"]);
    expect(
      buildEventList(s, { ...NO_EVENT_FILTERS, period: "2026-02" }).rows,
    ).toHaveLength(1);
  });

  it("participantes incompletos: contagem válida não é total comprovado", () => {
    const s = structuredClone(demoSnapshot) as SnapshotView;
    const id = s.events[0].id;
    const total = s.participants.filter((p) => p.eventId === id).length;
    const healthy = buildEventList(s, NO_EVENT_FILTERS).rows[0];
    expect(healthy.participantsProven).toBe(true);
    const drop = s.participants.find((p) => p.eventId === id)!;
    const part: SnapshotView = {
      ...s,
      participants: s.participants.filter((p) => p !== drop),
      availability: {
        unavailable: [],
        incomplete: ["participants"],
        diagnostics: [],
      },
    };
    const row = buildEventList(part, NO_EVENT_FILTERS).rows.find(
      (r) => r.event.id === id,
    )!;
    expect(row.participantCount).toBe(total - 1);
    expect(row.participantsProven).toBe(false);
    const d = buildEventDetail(part, id)!;
    expect(d.participantsProven).toBe(false);
    expect(d.costCents).toBeNull();
  });

  it("acertos incompletos não afirmam zero; Todos/Meus carimba o recorte", () => {
    const s = structuredClone(demoSnapshot) as SnapshotView;
    const id = s.events[0].id;
    const inc: SnapshotView = {
      ...s,
      availability: {
        unavailable: [],
        incomplete: ["settlements"],
        diagnostics: [],
      },
    };
    expect(buildEventDetail(inc, id)!.settlementsProven).toBe(false);
    expect(buildEventDetail(s, id, "mine")!.scope).toBe("mine");
    expect(buildEventDetail(s, id)!.participantTotal).toBeGreaterThan(0);
  });
});
