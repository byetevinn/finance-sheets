import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrivacyProvider } from "../../../shared/privacy/privacy-context";
import { createPrivacyStore } from "../../../shared/privacy/privacy-store";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import type { ExpenseView } from "../../../shared/lib/snapshot-view";
import { EventExpenses } from "../EventExpenses";
import type { EventDetail, EventScope, ExpenseRow } from "../lib/event-model";

const base: ExpenseView = {
  id: "x",
  eventId: "e1",
  description: "Despesa sintética",
  category: null,
  date: "2027-01-06",
  payerId: "p1",
  amountCents: 36_000,
  currency: "BRL",
  originalAmount: 360,
  exchangeRate: null,
  method: "pix",
  installmentCount: null,
  firstDueDate: null,
  lastDueDate: null,
  purchaseId: null,
  kind: "expense",
  reversalId: null,
  installmentCents: null,
};

function row(
  id: string,
  over: Partial<ExpenseView>,
  ownerShareCents: number | null = null,
): ExpenseRow {
  return {
    expense: { ...base, id, description: `Item ${id}`, ...over },
    payerName: "Pessoa Exemplo",
    splitTotalCents: null,
    splitMismatch: false,
    ownerShareCents,
    split: [],
  };
}

function render(
  rows: ExpenseRow[],
  scope: EventScope = "all",
  locale: "pt-BR" | "en" = "pt-BR",
  hidden = false,
) {
  const store = createPrivacyStore({
    getItem: () => (hidden ? "1" : "0"),
    setItem: () => undefined,
  });
  const detail = { expenses: rows, categories: [] } as unknown as EventDetail;
  return renderToString(
    <LocaleContext.Provider value={locale}>
      <PrivacyProvider store={store} personalStore={store}>
        <EventExpenses detail={detail} scope={scope} />
      </PrivacyProvider>
    </LocaleContext.Provider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|\s/g, " ");
}

describe("EventExpenses: ausência não é zero (#87)", () => {
  it("pagamento único positivo mostra o total e nenhum 1× nem R$0,00", () => {
    const h = render([
      row("a", { installmentCount: 1, installmentCents: null }),
      row("b", { installmentCount: null }),
    ]);
    expect(h).toContain("360,00");
    expect(h).not.toContain("1×");
    expect(h).not.toContain("R$ 0,00");
  });

  it("parcelas conhecidas mostram quantidade e valor", () => {
    const h = render([
      row("a", { installmentCount: 3, installmentCents: 12_000 }),
    ]);
    expect(h).toContain("3× ");
    expect(h).toContain("120,00");
  });

  it("parcela desconhecida indica não informada, sem zero artificial", () => {
    const h = render([
      row("a", { installmentCount: 3, installmentCents: null }),
    ]);
    expect(h).toContain("3× Parcela não informada");
    expect(h).not.toContain("R$ 0,00");
    expect(render([row("a", { installmentCount: 3 })], "all", "en")).toContain(
      "3× Installment not informed",
    );
  });

  it("zero real de parcela é preservado", () => {
    expect(
      render([row("a", { installmentCount: 2, installmentCents: 0 })]),
    ).toContain("2× R$ 0,00");
  });

  it("quota desconhecida é traço com texto acessível; zero real aparece como zero", () => {
    const h = render(
      [row("a", {}, null), row("b", { amountCents: 100 }, 0)],
      "mine",
    );
    expect(h).toContain("Valor desconhecido");
    expect(h).toContain("R$ 0,00");
    // ResponsiveTable renders table + list: one real zero appears twice, never from the unknown row.
    expect(h.match(/R\$ 0,00/g)).toHaveLength(2);
  });

  it("no escopo Todos a coluna de quota não aparece", () => {
    expect(render([row("a", {}, 500)], "all")).not.toContain("Sua parte");
  });

  it("estornos negativos e rótulo de estorno permanecem", () => {
    const h = render([
      row("r", { kind: "refund", amountCents: -10_000, installmentCount: 1 }),
    ]);
    expect(h).toContain("estorno");
    expect(h).toContain("100,00");
    expect(h).not.toContain("1×");
  });

  it("privacidade mascara valores e a nota de parcela conhecida", () => {
    const h = render(
      [row("a", { installmentCount: 3, installmentCents: 12_000 }, 4_000)],
      "mine",
      "pt-BR",
      true,
    );
    expect(h).not.toContain("120,00");
    expect(h).not.toContain("360,00");
    expect(h).not.toContain("40,00");
    expect(h).toContain("R$ •••••");
  });
});
