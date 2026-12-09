import { describe, expect, it } from "vitest";
import { debt, person, receipt } from "../../../shared/session/demo-builders";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildPeople } from "../lib/people-model";
import { buildPersonHistory } from "../lib/person-history";
import { eventLinksOf } from "../lib/person-links";
import { upcomingOf } from "../lib/person-upcoming";

const TODAY = "2026-12-07";
const people = (s: SnapshotView, id: string) =>
  buildPeople(s, TODAY).rows.find((r) => r.person.id === id)!;

describe("histórico individual: data real, competência e sem data", () => {
  const s: SnapshotView = {
    ...structuredClone(demoSnapshot),
    people: [person("p-h", "Hist")],
    debts: [debt({ id: "dh", personId: "p-h", balanceCents: 100 })],
    payables: [],
    payments: [],
    receipts: [
      receipt({
        id: "r-data",
        debtId: "dh",
        personId: "p-h",
        date: "2026-03-10",
        referenceMonth: "2026-01",
        amountCents: 100,
      }),
      receipt({
        id: "r-comp",
        debtId: "dh",
        personId: "p-h",
        date: null,
        referenceMonth: "2026-02",
        amountCents: 200,
      }),
      receipt({
        id: "r-nada",
        debtId: "dh",
        personId: "p-h",
        date: null,
        referenceMonth: null,
        amountCents: null,
      }),
    ],
    agreements: [],
    history: [],
    installments: [],
  };
  it("separa os três grupos e não fabrica data", () => {
    const h = buildPersonHistory(s, people(s, "p-h"));
    expect(h.dated.map((e) => e.key)).toEqual(["r:r-data"]);
    expect(h.dated[0]).toMatchObject({
      date: "2026-03-10",
      referenceMonth: "2026-01",
    });
    expect(h.competenceOnly.map((e) => e.key)).toEqual(["r:r-comp"]);
    expect(h.competenceOnly[0].date).toBeNull();
    expect(h.undated.map((e) => e.key)).toEqual(["r:r-nada"]);
    expect(h.undated[0].amountCents).toBeNull();
  });
  it("pagamento sem data com competência do mês entra só em competência; só do próprio credor", () => {
    const withPay: SnapshotView = {
      ...demoSnapshot,
      payments: [
        {
          ...demoSnapshot.payments[0],
          id: "pg",
          payableId: "a1",
          personId: "p-elisa",
          date: null,
          referenceMonth: "2026-11",
          monthBasis: "Competência da conta",
        },
      ],
    };
    const elisa = buildPersonHistory(withPay, people(withPay, "p-elisa"));
    expect(elisa.competenceOnly.map((e) => e.key)).toEqual(["p:pg"]);
    expect(
      buildPersonHistory(withPay, people(withPay, "p-ana")).competenceOnly,
    ).toEqual([]);
  });
});

describe("próximos vencimentos e vínculos", () => {
  it("lista só vencimentos futuros abertos da pessoa; sem data é contado, não listado", () => {
    const elisa = upcomingOf(demoSnapshot, "p-elisa", "2026-12-07");
    expect(elisa.state).toBe("ready");
    if (elisa.state === "ready") {
      expect(elisa.items.map((i) => i.id)).toEqual(["a:a1"]);
      expect(elisa.items[0].kind).toBe("payable");
    }
    const davi = upcomingOf(demoSnapshot, "p-davi", "2026-12-07");
    if (davi.state === "ready") {
      expect(davi.items).toEqual([]);
      expect(davi.undatedCount).toBe(1);
    }
  });
  it("agenda indisponível é explícita, não lista vazia", () => {
    const s: SnapshotView = {
      ...demoSnapshot,
      availability: { unavailable: ["participants"], diagnostics: [] },
    };
    expect(upcomingOf(s, "p-elisa", TODAY)).toEqual({ state: "unavailable" });
    expect(eventLinksOf(s, "p-elisa")).toEqual({ state: "unavailable" });
  });
  it("eventos vinculados por ID de dono ou participante", () => {
    const owner = demoSnapshot.events[0].ownerId!;
    const r = eventLinksOf(demoSnapshot, owner);
    expect(r.state).toBe("ready");
    if (r.state === "ready") expect(r.events.length).toBeGreaterThan(0);
    const none = eventLinksOf(demoSnapshot, "p-inexistente");
    expect(none).toEqual({ state: "ready", events: [] });
  });
});
