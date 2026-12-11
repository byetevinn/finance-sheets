import { describe, expect, it } from "vitest";
import { buildBilateralSummary } from "../copy/bilateral-summary";
import { composeBilateral } from "../copy/bilateral-text";
import { shareSnapshot, TODAY } from "./share-fixture";

const month = { kind: "thisMonth" } as const;
const all = { kind: "all" } as const;

describe("resumo bilateral (#149): mesmo recorte nos dois sentidos, em centavos", () => {
  it("mês atual: receber 100,00, pagar 250,00, líquido negativo (você paga)", () => {
    const b = buildBilateralSummary(shareSnapshot(), "pa", month, TODAY, false);
    expect(b.receive.totalCents).toBe(10_000);
    expect(b.pay.totalCents).toBe(25_000);
    expect(b.netCents).toBe(-15_000);
    expect(b.direction).toBe("pay");
    expect(b.copyable).toBe(true);
  });

  it("todo saldo: parcela futura entra nos dois lados do mesmo recorte; líquido positivo", () => {
    const b = buildBilateralSummary(shareSnapshot(), "pa", all, TODAY, false);
    expect(b.receive.totalCents).toBe(60_000);
    expect(b.pay.totalCents).toBe(25_000);
    expect(b.netCents).toBe(35_000);
    expect(b.direction).toBe("receive");
  });

  it("saldo zero é direção 'equilibrado' comprovada, não ausência", () => {
    const b = buildBilateralSummary(shareSnapshot(), "pz", month, TODAY, false);
    expect(b.netCents).toBe(0);
    expect(b.direction).toBe("even");
    expect(b.copyable).toBe(true);
  });

  it("homônimo com outro ID não vaza obrigações; quitados não entram", () => {
    const s = shareSnapshot();
    const a = buildBilateralSummary(s, "pa", all, TODAY, false);
    const homonym = buildBilateralSummary(s, "pb", all, TODAY, false);
    expect(a.pay.totalCents).toBe(25_000);
    expect(homonym.pay.totalCents).toBe(99_900);
    expect(homonym.receive.totalCents).toBe(0);
    expect(a.receive.summary?.warnings).toEqual([]);
  });

  it("nada em aberto nos dois sentidos: vazio comprovado, sem cópia", () => {
    const b = buildBilateralSummary(
      shareSnapshot(),
      "pa",
      { kind: "month", month: "2030-01" },
      TODAY,
      false,
    );
    expect(b.empty).toBe(true);
    expect(b.netCents).toBe(0);
    expect(b.copyable).toBe(false);
  });

  it("pagamentos incompletos: a pagar sem total, líquido nulo, receber preservado", () => {
    const s = shareSnapshot({
      availability: {
        unavailable: [],
        incomplete: ["payments"],
        diagnostics: [],
      },
    });
    const b = buildBilateralSummary(s, "pa", month, TODAY, false);
    expect(b.pay.status).toBe("incomplete");
    expect(b.pay.totalCents).toBeNull();
    expect(b.receive.totalCents).toBe(10_000);
    expect(b.netCents).toBeNull();
    expect(b.direction).toBeNull();
    expect(b.copyable).toBe(false);
  });

  it("recebíveis indisponíveis: lado sem resumo; a pagar preservado", () => {
    const s = shareSnapshot({
      availability: { unavailable: ["debts"], diagnostics: [] },
    });
    const b = buildBilateralSummary(s, "pa", month, TODAY, false);
    expect(b.receive.status).toBe("unavailable");
    expect(b.receive.summary).toBeNull();
    expect(b.pay.totalCents).toBe(25_000);
    expect(b.netCents).toBeNull();
  });

  it("conta a pagar com precisão desconhecida isola o lado: nunca vira zero", () => {
    const s = shareSnapshot();
    s.payables[0] = { ...s.payables[0], datePrecision: "talvez" };
    const b = buildBilateralSummary(s, "pa", month, TODAY, false);
    expect(b.pay.summary?.warnings[0]?.kind).toBe("unknownDate");
    expect(b.pay.totalCents).toBeNull();
    expect(b.copyable).toBe(false);
  });

  it("conta a pagar com saldo divergente do original − pago é isolada", () => {
    const s = shareSnapshot();
    s.payables[0] = { ...s.payables[0], paidCents: 5_000 };
    const b = buildBilateralSummary(s, "pa", month, TODAY, false);
    expect(b.pay.summary?.warnings[0]?.kind).toBe("divergent");
    expect(b.netCents).toBeNull();
  });
});

describe("texto do resumo bilateral: prévia = cópia, sem compensar", () => {
  const b = buildBilateralSummary(shareSnapshot(), "pa", month, TODAY, false);

  it("detalhado em WhatsApp: seções, linhas, totais e líquido em centavos", () => {
    const text = composeBilateral(b, "pt-BR", "whatsapp", "detailed", TODAY);
    expect(text).toContain("*A receber de você*");
    expect(text).toContain("*Tenho a pagar*");
    expect(text).toContain("Empréstimo A — R$ 100,00");
    expect(text).toContain("Conta com Ana — R$ 250,00");
    expect(text).toContain("*Total a receber: R$ 100,00*");
    expect(text).toContain("*Total a pagar: R$ 250,00*");
    expect(text).toContain("eu devo a você R$ 150,00");
    expect(text).toContain("Nenhuma compensação");
    expect(text).not.toContain("Ana Exemplo Ana");
  });

  it("texto simples não leva marcadores; resumido não lista itens; inglês usa ISO", () => {
    const plain = composeBilateral(b, "pt-BR", "plain", "concise", TODAY);
    expect(plain).not.toContain("*");
    expect(plain).not.toContain("Empréstimo A");
    const en = composeBilateral(b, "en", "plain", "detailed", TODAY);
    expect(en).toContain("2026-12-15");
    expect(en).toContain("I owe you");
  });

  it("zero: 'equilibrado' com R$ 0,00", () => {
    const z = buildBilateralSummary(shareSnapshot(), "pz", month, TODAY, false);
    expect(composeBilateral(z, "pt-BR", "plain", "concise", TODAY)).toContain(
      "equilibrado, ninguém deve (R$ 0,00)",
    );
  });
});
