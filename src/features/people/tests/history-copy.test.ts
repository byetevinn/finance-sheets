import { describe, expect, it } from "vitest";
import { buildHistoryCopy, historyMonths } from "../copy/history-copy";
import { composeHistory } from "../copy/history-text";
import { receipt } from "../../../shared/session/demo-builders";
import { shareSnapshot, TODAY } from "./share-fixture";

const all = { kind: "all" } as const;

describe("histórico copiável (#129): data real, competência e sem data", () => {
  it("todo o histórico: recebido conciliado com o débito, quitado contado, saldo à parte", () => {
    const h = buildHistoryCopy(shareSnapshot(), "pa", all, TODAY);
    expect(h.warnings).toEqual([]);
    expect(h.receivedCents).toBe(60_000);
    expect(h.settledCount).toBe(1);
    expect(h.movements.map((m) => m.basis)).toEqual(["competence", "date"]);
    const da = h.obligations.find((o) => o.id === "da");
    expect(da?.balanceCents).toBe(60_000); // posição atual, fora dos movimentos
    expect(h.copyable).toBe(true);
  });

  it("período por competência: movimento sem data entra pela competência; fora do recorte não soma", () => {
    const june = buildHistoryCopy(
      shareSnapshot(),
      "pa",
      { kind: "range", from: "2026-06", to: "2026-06" },
      TODAY,
    );
    expect(june.movements.map((m) => m.key)).toEqual(["r:rq"]);
    expect(june.receivedCents).toBe(20_000);
    expect(june.obligations.map((o) => o.id)).toEqual(["dq"]);
    // data real em outubro vence a competência de setembro
    const sep = buildHistoryCopy(
      shareSnapshot(),
      "pa",
      { kind: "range", from: "2026-09", to: "2026-09" },
      TODAY,
    );
    expect(sep.movements).toHaveLength(0);
    const oct = buildHistoryCopy(
      shareSnapshot(),
      "pa",
      { kind: "range", from: "2026-10", to: "2026-10" },
      TODAY,
    );
    expect(oct.receivedCents).toBe(40_000);
  });

  it("movimento sem data nem competência: contado fora do recorte, nunca somado", () => {
    const s = shareSnapshot();
    s.receipts = [
      ...s.receipts,
      receipt({ id: "rn", debtId: "da", personId: "pa", amountCents: 0 }),
    ];
    const h = buildHistoryCopy(
      s,
      "pa",
      { kind: "range", from: "2026-01", to: "2026-12" },
      TODAY,
    );
    expect(h.undatedOutside).toBe(1);
    expect(h.movements.some((m) => m.key === "r:rn")).toBe(false);
    expect(buildHistoryCopy(s, "pa", all, TODAY).movements).toHaveLength(3);
  });

  it("recebido divergente do total do débito bloqueia a cópia", () => {
    const s = shareSnapshot();
    s.receipts[0] = { ...s.receipts[0], amountCents: 39_999 };
    const h = buildHistoryCopy(s, "pa", all, TODAY);
    expect(h.warnings).toContain("divergent");
    expect(h.copyable).toBe(false);
    expect(h.receivedCents).toBeNull();
  });

  it("valor desconhecido, fonte incompleta e histórico incompleto bloqueiam", () => {
    const unknown = shareSnapshot();
    unknown.receipts[1] = {
      ...unknown.receipts[1],
      amountCents: null as unknown as number,
    };
    expect(buildHistoryCopy(unknown, "pa", all, TODAY).warnings).toContain(
      "unknown",
    );
    const side = shareSnapshot({
      availability: {
        unavailable: [],
        incomplete: ["receipts"],
        diagnostics: [],
      },
    });
    expect(buildHistoryCopy(side, "pa", all, TODAY).copyable).toBe(false);
    const records = shareSnapshot({
      availability: {
        unavailable: [],
        incomplete: ["history"],
        diagnostics: [],
      },
    });
    expect(buildHistoryCopy(records, "pa", all, TODAY).warnings).toContain(
      "records",
    );
  });

  it("meses oferecidos vêm só de movimentos da própria pessoa", () => {
    expect(historyMonths(shareSnapshot(), "pa")).toEqual([
      "2026-06",
      "2026-10",
    ]);
    expect(historyMonths(shareSnapshot(), "pb")).toEqual([]);
  });
});

describe("texto do histórico: saldo atual separado, datas distintas", () => {
  const h = buildHistoryCopy(shareSnapshot(), "pa", all, TODAY);

  it("completo/detalhado: competência rotulada, sem inventar data, saldo como posição", () => {
    const text = composeHistory(h, "pt-BR", "plain", "detailed", TODAY);
    expect(text).toContain("08/12/2026");
    expect(text).toContain("05/10/2026 — recebido R$ 400,00");
    expect(text).toContain("competência Junho de 2026 — recebido R$ 200,00");
    expect(text).toContain("saldo atual R$ 600,00");
    expect(text).toContain("não faz parte do histórico do período");
    expect(text).toContain("Débitos quitados: 1");
  });

  it("resumido não lista movimentos; WhatsApp usa negrito; inglês usa ISO", () => {
    const short = composeHistory(h, "pt-BR", "whatsapp", "summary", TODAY);
    expect(short).toContain("*Histórico financeiro — Ana Exemplo*");
    expect(short).not.toContain("Movimentos do período");
    expect(composeHistory(h, "en", "plain", "complete", TODAY)).toContain(
      "2026-10-05",
    );
  });
});

describe("histórico completo: acordos, versões e progresso comprovados", () => {
  it("lista acordo (versão/modalidade), plano substituído e progresso só quando provado", () => {
    const s = shareSnapshot();
    s.agreements = [
      {
        id: "ag1",
        obligationId: "da",
        version: 2,
        modality: "Parcelado",
        status: "ativo",
        startDate: "2026-09-01",
        datePrecision: "exact",
        monthlyMinimumCents: null,
        installmentCount: 2,
        agreedDay: null,
        notes: null,
        endDate: null,
        scope: "Dívida",
      },
    ];
    s.installments = [
      ...s.installments,
      {
        ...s.installments[0],
        id: "iold",
        version: 0,
        planState: "substituido",
        balanceCents: 0,
        receivedCents: 0,
        expectedCents: 0,
      },
    ];
    const h = buildHistoryCopy(s, "pa", all, TODAY);
    const da = h.obligations.find((o) => o.id === "da");
    expect(da?.agreements).toHaveLength(1);
    expect(da?.supersededVersions).toBe(1);
    expect(da?.plan).toEqual({ total: 2, paid: 0, partial: 1 });
    const text = composeHistory(h, "pt-BR", "plain", "complete", TODAY);
    expect(text).toContain("Acordo versão 2 (Parcelado), desde 01/09/2026");
    expect(text).toContain("Planos anteriores substituídos: 1");
    expect(text).toContain(
      "Progresso do plano atual: 0/2 parcelas pagas, 1 parcial",
    );
    // detalhado não traz acordos
    expect(
      composeHistory(h, "pt-BR", "plain", "detailed", TODAY),
    ).not.toContain("Acordo versão");
  });
});
