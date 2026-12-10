import { buildRow, PAST, reais, type LabModel } from "./lab-model";

type Put = (key: Parameters<typeof buildRow>[0], rows: unknown[][]) => void;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Eventos, participantes, despesas, rateios e acertos (colunas automáticas simuladas). */
export function renderEvents(model: LabModel, put: Put): void {
  const transferred = (
    eventId: string,
    person: string,
    side: "debtorId" | "creditorId",
  ) =>
    sum(
      model.settlements
        .filter(
          (s) =>
            s.eventId === eventId &&
            s.kind === "Transferência" &&
            s.status === "Ativo" &&
            s[side] === person,
        )
        .map((s) => s.cents),
    );
  const balance = (
    e: LabModel["events"][number],
    person: string,
    index: number,
  ) =>
    sum(e.expenses.filter((x) => x.payerId === person).map((x) => x.cents)) -
    sum(e.expenses.map((x) => x.shares[index])) +
    transferred(e.id, person, "debtorId") -
    transferred(e.id, person, "creditorId");
  put(
    "events",
    model.events.map((e) =>
      buildRow("events", {
        id: e.id,
        name: "Evento fictício",
        status: "Em andamento",
        ownerId: e.ownerId,
        totalCents: reais(sum(e.expenses.map((x) => x.cents))),
        ownerBalanceCents: reais(
          balance(e, e.ownerId, e.participantIds.indexOf(e.ownerId)),
        ),
      }),
    ),
  );
  put(
    "participants",
    model.events.flatMap((e) =>
      e.participantIds.map((id, index) =>
        buildRow("participants", {
          id: `PTC-${e.id}-${id}`,
          eventId: e.id,
          personId: id,
          weight: 1,
          advancedCents: reais(
            sum(e.expenses.filter((x) => x.payerId === id).map((x) => x.cents)),
          ),
          shareCents: reais(sum(e.expenses.map((x) => x.shares[index]))),
          transferredCents: reais(transferred(e.id, id, "debtorId")),
          receivedCents: reais(transferred(e.id, id, "creditorId")),
          balanceCents: reais(balance(e, id, index)),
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
          description:
            x.kind === "Estorno" ? "Estorno fictício" : "Despesa fictícia",
          category: "Alimentação",
          date: PAST + 10,
          payerId: x.payerId,
          currency: x.currency,
          originalAmount: x.originalAmount,
          exchangeRate: x.exchangeRate,
          amountCents: reais(x.cents),
          installmentCount: 1,
          kind: x.kind,
          reversalId: x.reversesId ?? "",
        }),
      ),
    ),
  );
  put(
    "splits",
    model.events.flatMap((e) =>
      e.expenses.flatMap((x) =>
        x.shares.map((share, i) =>
          buildRow("splits", {
            id: `RAT-${x.id}-${i + 1}`,
            expenseId: x.id,
            personId: e.participantIds[i],
            mode: "Peso",
            weightOrValue: 1,
            eventId: e.id,
            shareCents: reais(share),
          }),
        ),
      ),
    ),
  );
  put(
    "settlements",
    model.settlements.map((s) => {
      const paid = sum(
        model.settlements
          .filter((c) => c.parentId === s.id && c.status === "Ativo")
          .map((c) => c.cents),
      );
      const defined = s.kind === "Definido";
      return buildRow("settlements", {
        id: s.id,
        eventId: s.eventId,
        debtorId: s.debtorId,
        creditorId: s.creditorId,
        amountCents: reais(s.cents),
        kind: s.kind,
        status: s.status,
        date: PAST + 20,
        paidCents: defined ? reais(paid) : "",
        balanceCents: defined ? reais(s.cents - paid) : "",
        parentId: s.parentId ?? "",
      });
    }),
  );
}
