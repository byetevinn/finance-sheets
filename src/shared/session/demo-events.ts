import type {
  EventView,
  ExpenseView,
  ParticipantView,
  PersonView,
  SettlementView,
  SplitView,
} from "../lib/snapshot-view";

/** Synthetic event with 12 participants (one couple), unequal split, refund, installments and a partial transfer. */

/** Largest-remainder allocation so shares always sum exactly to the amount (fixture generation only). */
export function allocate(amountCents: number, weights: number[]): number[] {
  const sign = amountCents < 0 ? -1 : 1;
  const abs = Math.abs(amountCents);
  const total = weights.reduce((a, w) => a + w, 0);
  const base = weights.map((w) => Math.floor((abs * w) / total));
  let rest = abs - base.reduce((a, b) => a + b, 0);
  const order = weights
    .map((w, i) => ({ i, frac: (abs * w) % total }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest === 0) break;
    base[i] += 1;
    rest -= 1;
  }
  return base.map((v) => sign * v);
}

const friends = ["f1", "f2", "f3", "f4", "f5", "f6", "f7"].map<PersonView>(
  (k, n) => ({
    id: `p-${k}`,
    name: `Amigo ${n + 1} Fictício`,
    nickname: null,
    notes: null,
  }),
);
export const demoEventPeople: PersonView[] = friends;

const ids = [
  "p-ana",
  "p-bruno",
  "p-carla",
  "p-davi",
  "p-elisa",
  ...friends.map((f) => f.id),
];
const names: Record<string, string> = {
  "p-ana": "Ana Exemplo",
  "p-bruno": "Casal Teste (Bruno e parceira)",
  "p-carla": "Carla Modelo",
  "p-davi": "Davi Fictício",
  "p-elisa": "Elisa Demo",
  ...Object.fromEntries(friends.map((f) => [f.id, f.name])),
};
const weightOf = (id: string) => (id === "p-bruno" ? 2 : 1);
const EV = "ev1";

const exp = (
  p: Partial<ExpenseView> &
    Pick<ExpenseView, "id" | "description" | "payerId" | "amountCents">,
): ExpenseView => ({
  eventId: EV,
  category: null,
  date: "2027-01-06",
  currency: "BRL",
  originalAmount: (p.amountCents ?? 0) / 100,
  exchangeRate: null,
  method: "pix",
  installmentCount: null,
  firstDueDate: null,
  lastDueDate: null,
  purchaseId: null,
  kind: "expense",
  reversalId: null,
  installmentCents: null,
  ...p,
});

export const demoExpenses: ExpenseView[] = [
  exp({
    id: "x1",
    description: "Hospedagem fictícia",
    category: "lodging",
    payerId: "p-ana",
    amountCents: 100_000,
  }),
  exp({
    id: "x2",
    description: "Passeios fictícios",
    category: "tours",
    payerId: "p-bruno",
    amountCents: 90_000,
  }),
  exp({
    id: "x3",
    description: "Transporte fictício",
    category: "transport",
    payerId: "p-elisa",
    amountCents: 60_000,
  }),
  exp({
    id: "x4",
    description: "Estorno de passeio fictício",
    category: "tours",
    payerId: "p-bruno",
    amountCents: -10_000,
    kind: "refund",
    reversalId: "x2",
  }),
  exp({
    id: "x5",
    description: "Compra parcelada fictícia",
    category: "shopping",
    payerId: "p-davi",
    amountCents: 36_000,
    installmentCount: 3,
    installmentCents: 12_000,
    firstDueDate: "2027-01-10",
    lastDueDate: "2027-03-10",
    purchaseId: "pc1",
  }),
];

export const demoSplits: SplitView[] = demoExpenses.flatMap((x) => {
  const weighted = x.id === "x1";
  const weights = ids.map((id) => (weighted ? weightOf(id) : 1));
  const shares = allocate(x.amountCents ?? 0, weights);
  return ids.map<SplitView>((id, i) => ({
    id: `${x.id}-${id}`,
    expenseId: x.id,
    personId: id,
    eventId: EV,
    mode: weighted ? "weighted" : "equal",
    weightOrValue: weights[i],
    shareCents: shares[i],
  }));
});

const TRANSFER = { from: "p-f1", to: "p-ana", cents: 5_000 };

export const demoParticipants: ParticipantView[] = ids.map((id) => {
  const advancedCents = demoExpenses
    .filter((x) => x.payerId === id)
    .reduce((a, x) => a + (x.amountCents ?? 0), 0);
  const shareCents = demoSplits
    .filter((s) => s.personId === id)
    .reduce((a, s) => a + (s.shareCents ?? 0), 0);
  const transferredCents = id === TRANSFER.from ? TRANSFER.cents : 0;
  const receivedCents = id === TRANSFER.to ? TRANSFER.cents : 0;
  return {
    id: `pt-${id}`,
    eventId: EV,
    personId: id,
    name: names[id],
    weight: weightOf(id),
    advancedCents,
    shareCents,
    transferredCents,
    receivedCents,
    balanceCents: advancedCents - shareCents + transferredCents - receivedCents,
  };
});

export const demoSettlements: SettlementView[] = [
  {
    id: "s1",
    eventId: EV,
    debtorId: "p-f1",
    creditorId: "p-ana",
    amountCents: 5_000,
    kind: "transfer",
    status: "paid",
    date: "2027-01-12",
    obligationId: null,
    paidCents: 5_000,
    balanceCents: 0,
    parentId: null,
    dueDate: null,
  },
];

const ownerBalance =
  demoParticipants.find((p) => p.personId === "p-ana")!.balanceCents ?? 0;

export const demoEvents: EventView[] = [
  {
    id: EV,
    name: "Viagem fictícia de verão",
    kind: "trip",
    status: "review",
    origin: "Cidade A",
    destination: "Cidade B",
    startDate: "2027-01-05",
    endDate: "2027-01-09",
    itinerary:
      "Dia 1: chegada e hospedagem. Dia 2: passeios. Dia 3: retorno (roteiro fictício).",
    ownerId: "p-ana",
    totalCents: demoExpenses.reduce((a, x) => a + (x.amountCents ?? 0), 0),
    ownerBalanceCents: ownerBalance,
    provisionalReceivableCents: Math.max(ownerBalance, 0),
    provisionalPayableCents: Math.max(-ownerBalance, 0),
    notes: null,
  },
  {
    id: "ev2",
    name: "Jantar de teste",
    kind: "dinner",
    status: "settled",
    origin: null,
    destination: null,
    startDate: "2026-10-03",
    endDate: "2026-10-03",
    itinerary: null,
    ownerId: "p-ana",
    totalCents: 40_000,
    ownerBalanceCents: 0,
    provisionalReceivableCents: 0,
    provisionalPayableCents: 0,
    notes: null,
  },
];
