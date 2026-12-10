import { buildRow, PAST, reais, type LabModel } from "./lab-model";

type Put = (key: Parameters<typeof buildRow>[0], rows: unknown[][]) => void;
/** Peso positivo mínimo (em centavos) de uma cota zero em rateio por `Peso`. */
export const ZERO_SHARE_WEIGHT = 0.001;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Eventos, participantes, despesas, rateios e acertos (colunas automáticas simuladas). */
export function renderEvents(model: LabModel, put: Put): void {
  // Acertos!J (pai) = transferências filhas ativas + pagamentos das contas vinculadas (F), cada
  // movimentação distinta exatamente uma vez; cancelados e a filha (J = 0) não contam de novo.
  const linkedPayments = (settlementId: string) =>
    sum(
      model.payables
        .filter((p) => p.settlementId === settlementId)
        .flatMap((p) => p.payments.map((x) => x.cents)),
    );
  const childTransfers = (settlementId: string) =>
    sum(
      model.settlements
        .filter((c) => c.parentId === settlementId && c.status === "Ativo")
        .map((c) => c.cents),
    );
  const transferred = (
    eventId: string,
    person: string,
    side: "debtorId" | "creditorId",
  ) =>
    sum(
      model.settlements
        .filter(
          (s) =>
            s.eventId === eventId && s.status === "Ativo" && s[side] === person,
        )
        .map((s) =>
          s.kind === "Transferência" ? s.cents : linkedPayments(s.id),
        ),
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
  // Projeção das partes explícitas do modelo nas entradas de `Rateios` (D/E) de modo que a fórmula
  // `Rateios!G` as reproduza EXATAMENTE (todas as linhas da despesa usam o mesmo modo, senão REVISAR):
  // `Valor fixo` (E = |parte|, G = SIGN(total)·E) quando todas as partes são não nulas; com cota
  // zero, `Peso` com peso = |parte| em centavos (G acumulado = parte exata) e peso positivo mínimo
  // (ZERO_SHARE_WEIGHT) nas linhas de cota zero, pois E ≤ 0 seria REVISAR; o desvio acumulado
  // (≤ n·0,001 centavo) nunca muda o arredondamento ao centavo.
  put(
    "splits",
    model.events.flatMap((e) =>
      e.expenses.flatMap((x) => {
        const fixed = x.shares.every((share) => share !== 0);
        return x.shares.map((share, i) =>
          buildRow("splits", {
            id: `RAT-${x.id}-${i + 1}`,
            expenseId: x.id,
            personId: e.participantIds[i],
            mode: fixed ? "Valor fixo" : "Peso",
            weightOrValue: fixed
              ? reais(Math.abs(share))
              : share === 0
                ? ZERO_SHARE_WEIGHT
                : Math.abs(share),
            eventId: e.id,
            shareCents: reais(share),
          }),
        );
      }),
    ),
  );
  put(
    "settlements",
    model.settlements.map((s) => {
      const paid = childTransfers(s.id) + linkedPayments(s.id);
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
