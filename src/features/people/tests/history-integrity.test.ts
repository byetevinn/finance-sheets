import { describe, expect, it } from "vitest";
import {
  bilateralMonths,
  buildBilateralSummary,
} from "../copy/bilateral-summary";
import { buildHistoryCopy } from "../copy/history-copy";
import { payable } from "../../../shared/session/demo-builders";
import { shareSnapshot, TODAY } from "./share-fixture";

const all = { kind: "all" } as const;

describe("F01: saldo divergente bloqueia o histórico em ambos os sentidos", () => {
  it("recebível com saldo 999999 (esperado 60000) não é copiável", () => {
    const s = shareSnapshot();
    s.debts = s.debts.map((d) =>
      d.id === "da" ? { ...d, balanceCents: 999_999 } : d,
    );
    const h = buildHistoryCopy(s, "pa", all, TODAY);
    expect(h.warnings).toContain("divergent");
    expect(h.copyable).toBe(false);
    expect(h.receivedCents).toBeNull();
  });

  it("conta quitada falsa (saldo 0, mas original − pago ≠ 0) bloqueia", () => {
    const s = shareSnapshot();
    s.debts = s.debts.map((d) =>
      d.id === "da" ? { ...d, balanceCents: 0 } : d,
    );
    expect(buildHistoryCopy(s, "pa", all, TODAY).copyable).toBe(false);
  });

  it("a pagar com saldo divergente bloqueia", () => {
    const s = shareSnapshot();
    s.payables = s.payables.map((p) =>
      p.id === "pya" ? { ...p, balanceCents: 1 } : p,
    );
    const h = buildHistoryCopy(s, "pa", all, TODAY);
    expect(h.warnings).toContain("divergent");
    expect(h.copyable).toBe(false);
  });

  it("cenário íntegro segue copiável", () => {
    expect(buildHistoryCopy(shareSnapshot(), "pa", all, TODAY).copyable).toBe(
      true,
    );
  });

  it("resumo bilateral também bloqueia dívida sem parcelas cujo saldo diverge de original+ajustes−recebido", () => {
    const s = shareSnapshot();
    s.installments = s.installments.filter((i) => i.debtId !== "da");
    s.debts = s.debts.map((d) =>
      d.id === "da"
        ? {
            ...d,
            balanceCents: 999_999,
            overdueCents: 999_999,
            undatedCents: 0,
            scheduledCents: 0,
          }
        : d,
    );
    const b = buildBilateralSummary(s, "pa", { kind: "all" }, TODAY, false);
    expect(b.receive.status).toBe("incomplete");
    expect(b.copyable).toBe(false);
  });
});

describe("F02: fonte indisponível degrada sem lançar", () => {
  it("history indisponível: lado a pagar preservado, cópia bloqueada", () => {
    const s = shareSnapshot({
      history: [],
      availability: { unavailable: ["history"], diagnostics: [] },
    });
    const h = buildHistoryCopy(s, "pa", all, TODAY);
    expect(h.warnings).toContain("side");
    expect(h.copyable).toBe(false);
    expect(h.obligations.every((o) => o.direction === "paid")).toBe(true);
    expect(h.obligations.length).toBeGreaterThan(0);
  });

  it("recupera ao voltar a fonte", () => {
    expect(buildHistoryCopy(shareSnapshot(), "pa", all, TODAY).copyable).toBe(
      true,
    );
  });
});

describe("F03/F04: seletor bilateral", () => {
  it("fontes indisponíveis ou parciais não lançam e mantêm o mês corrente", () => {
    for (const unavailable of [
      ["history"],
      ["debts"],
      ["installments"],
    ] as const) {
      const s = shareSnapshot({
        availability: { unavailable: [...unavailable], diagnostics: [] },
      });
      expect(() => bilateralMonths(s, "pa", TODAY)).not.toThrow();
      expect(bilateralMonths(s, "pa", TODAY)).toContain("2026-12");
    }
    const partial = shareSnapshot({
      availability: {
        unavailable: [],
        incomplete: ["payments"],
        diagnostics: [],
      },
    });
    expect(bilateralMonths(partial, "pa", TODAY)).toContain("2026-12");
  });

  it("une meses comprovados das duas direções, ordenados e sem duplicar", () => {
    const s = shareSnapshot();
    s.payables = [
      ...s.payables,
      payable({
        id: "pyc",
        creditorId: "pa",
        description: "Conta futura",
        dueDate: "2028-02-01",
        originalCents: 1_000,
        balanceCents: 1_000,
      }),
    ];
    expect(bilateralMonths(s, "pa", TODAY)).toEqual([
      "2026-12",
      "2027-01",
      "2028-02",
    ]);
    const b = buildBilateralSummary(
      s,
      "pa",
      { kind: "month", month: "2028-02" },
      TODAY,
      false,
    );
    expect(b.pay.totalCents).toBe(1_000);
  });

  it("pessoa só devedora ou sem dados mantém só o mês corrente", () => {
    expect(bilateralMonths(shareSnapshot(), "pz", TODAY)).toEqual(["2026-12"]);
  });
});

describe("F05: IDs iguais em tabelas distintas", () => {
  it("obrigação paga com ID igual ao de um recebível não entra no recorte", () => {
    const s = shareSnapshot();
    s.payables = [
      ...s.payables,
      payable({
        id: "da",
        creditorId: "pa",
        description: "Conta paga homônima",
        originalCents: 5_000,
        paidCents: 5_000,
        balanceCents: 0,
        status: "paid",
      }),
    ];
    s.payments = [
      ...s.payments,
      {
        id: "pm1",
        payableId: "da",
        personId: "pa",
        settlementId: null,
        date: "2026-03-01",
        amountCents: 5_000,
        method: "pix",
        referenceMonth: null,
        monthBasis: null,
      },
    ];
    const h = buildHistoryCopy(
      s,
      "pa",
      { kind: "range", from: "2026-10", to: "2026-10" },
      TODAY,
    );
    expect(h.obligations.map((o) => `${o.direction}:${o.id}`)).toEqual([
      "received:da",
    ]);
  });
});

describe("F05: acordos e registros de grupo por data efetiva", () => {
  const withEvents = () => {
    const s = shareSnapshot();
    s.debtGroups = [
      {
        id: "g1",
        personId: "pa",
        name: "Grupo Ana",
        kind: "Acordo",
        balanceCents: 0,
        originalCents: 0,
        receivedCents: 0,
        overdueCents: 0,
        undatedCents: 0,
        scheduledCents: 0,
      },
    ];
    s.agreements = [
      {
        id: "ag-g",
        obligationId: "g1",
        version: 1,
        modality: "Parcelado",
        status: "ativo",
        startDate: "2026-03-10",
        datePrecision: "exact",
        monthlyMinimumCents: null,
        installmentCount: 3,
        agreedDay: null,
        notes: null,
        endDate: null,
        scope: "Grupo",
      },
    ];
    s.history = [
      {
        id: "h-g",
        groupId: "g1",
        recordedAt: null,
        effectiveDate: null,
        debtId: null,
        kind: "Nota",
        before: null,
        after: null,
        relatedId: null,
        notes: null,
      },
    ];
    return s;
  };

  it("período sem movimento ainda lista o acordo do grupo, uma vez, sem valores", () => {
    const h = buildHistoryCopy(
      withEvents(),
      "pa",
      { kind: "range", from: "2026-03", to: "2026-03" },
      TODAY,
    );
    expect(h.events.map((e) => e.key)).toEqual(["a:ag-g"]);
    expect(h.events[0].scope).toBe("group");
    expect(h.movements).toHaveLength(0);
    expect(h.copyable).toBe(true);
    expect(h.undatedOutside).toBe(1); // registro sem data nunca é posicionado
  });

  it("recorte sem o evento o omite; todo o histórico traz os dois", () => {
    const s = withEvents();
    const out = buildHistoryCopy(
      s,
      "pa",
      { kind: "range", from: "2026-04", to: "2026-04" },
      TODAY,
    );
    expect(out.events).toHaveLength(0);
    expect(buildHistoryCopy(s, "pa", all, TODAY).events).toHaveLength(2);
  });
});
