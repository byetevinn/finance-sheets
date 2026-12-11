import { describe, expect, it } from "vitest";
import { copyText } from "../../../shared/copy/copy-clipboard";
import { buildDebtSummary } from "../copy/debt-summary-model";
import {
  formatDebtSummary,
  formatNumericDate,
} from "../copy/debt-summary-format";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

type Period = Parameters<typeof buildDebtSummary>[2];
const audit = snap(
  [
    d("d1", "Parcela de equipamento", 35_000),
    d("d2", "Atraso antigo", 20_000),
    d("d3", "Sem prazo", 10_000, { undatedCents: 10_000 }),
  ],
  [
    p("i1", "d1", 1, "2026-12-20", 35_000),
    p("i2", "d2", 1, "2026-10-10", 20_000),
  ],
);
const run = (
  s = audit,
  period: Period = { kind: "thisMonth" },
  others = false,
) => buildDebtSummary(s, "pa", period, TODAY, others);
const text = (
  sum: ReturnType<typeof run>,
  locale: "pt-BR" | "en" = "pt-BR",
  f: "plain" | "whatsapp" = "plain",
) => formatDebtSummary(sum, locale, f);

describe("formatação do resumo (idêntica à prévia)", () => {
  it("padrão: só a competência, com período e total confirmado de R$350,00", () => {
    expect(text(run())).toBe(
      [
        "Pessoa Exemplo",
        "Período: Este mês (Dezembro de 2026)",
        [
          "Dezembro de 2026",
          "- Parcela de equipamento — R$ 350,00 (venc. 20/12/2026)",
        ].join("\n"),
        "Total confirmado do período R$ 350,00",
      ].join("\n\n"),
    );
  });

  it("com outras pendências: seção separada, subtotal e total combinado de R$650,00 sem chamá-lo de total do mês", () => {
    const t = text(run(audit, { kind: "thisMonth" }, true));
    expect(t).toContain("Total confirmado do período R$ 350,00");
    expect(t).toContain("Outras pendências (fora do período)");
    expect(t).toContain(
      "Em atraso (fora do período)\n- Atraso antigo — R$ 200,00 (venc. 10/10/2026)",
    );
    expect(t).toContain("Sem prazo\n- Sem prazo — R$ 100,00");
    expect(t).toContain("Subtotal de outras pendências: R$ 300,00");
    expect(t).toContain(
      "Total combinado (período + outras pendências) R$ 650,00",
    );
    expect(t).not.toMatch(/Total do mês|Total em aberto no período/);
  });

  it("todos em aberto: total R$650,00 com seções de atraso e sem prazo", () => {
    const t = text(run(audit, { kind: "all" }));
    expect(t).toContain("Período: Todos os saldos em aberto");
    expect(t).toContain("Total em aberto (todos os saldos) R$ 650,00");
    expect(t.indexOf("Atraso anterior")).toBeLessThan(
      t.indexOf("Dezembro de 2026"),
    );
    expect(t.indexOf("Dezembro de 2026")).toBeLessThan(t.indexOf("Sem prazo"));
  });

  it("WhatsApp: negrito com asteriscos, bullets, sem saudação; mesmo conteúdo do texto simples", () => {
    const sum = run(audit, { kind: "thisMonth" }, true);
    const wa = text(sum, "pt-BR", "whatsapp");
    expect(wa).toContain("*Pessoa Exemplo*");
    expect(wa).toContain("*Dezembro de 2026*");
    expect(wa).toContain("• Parcela de equipamento — R$ 350,00");
    expect(wa).toContain("*Total confirmado do período R$ 350,00*");
    expect(wa).toContain(
      "*Total combinado (período + outras pendências) R$ 650,00*",
    );
    expect(wa).not.toMatch(/olá|bom dia|cobran|pague/i);
    expect(wa.replace(/\*/g, "").replace(/•/g, "-")).toBe(text(sum));
  });

  it("estimado separado do confirmado, com rótulo explícito", () => {
    const s = snap(
      [d("d1", "Confirmada", 10_000), d("d2", "Aprox", 4_000)],
      [
        p("i1", "d1", 1, "2026-12-15", 10_000),
        p("i2", "d2", 1, "2026-12-20", 4_000, {
          datePrecision: "approximate",
          forecastKind: null,
        }),
      ],
    );
    const t = text(run(s, { kind: "thisMonth" }, true));
    expect(t).toContain(
      "Estimado — data aproximada (não confirmado)\n- Aprox — R$ 40,00 (venc. aprox. 20/12/2026)",
    );
    expect(t).toContain("Subtotal estimado (não confirmado): R$ 40,00");
    expect(t).toContain("Total confirmado do período R$ 100,00");
  });

  it("próximos meses: período indicado e subtotais por mês", () => {
    const s = snap(
      [d("d1", "Plano", 50_000)],
      [
        p("i1", "d1", 1, "2027-01-10", 25_000),
        p("i2", "d1", 2, "2027-02-10", 25_000),
      ],
    );
    const t = text(run(s, { kind: "next" }));
    expect(t).toContain("Período: Próximos meses, a partir de Janeiro de 2027");
    expect(t).toContain("(parcela 1, venc. 10/01/2027)");
    expect(t.match(/Subtotal: R\$ 250,00/g)).toHaveLength(2);
    expect(t).toContain("Total confirmado do período R$ 500,00");
  });

  it("inglês usa datas ISO, moeda e rótulos localizados", () => {
    const t = text(run(), "en");
    expect(t).toContain("Period: This month (December 2026)");
    expect(t).toContain("(due 2026-12-20)");
    expect(t).toContain("Confirmed total for the period R$350.00");
    expect(formatNumericDate("2026-12-05", "pt-BR")).toBe("05/12/2026");
    expect(formatNumericDate("2026-12-05", "en")).toBe("2026-12-05");
  });

  it("parcial: abre com aviso, usa rótulos de subtotal parcial e nunca 'total'", () => {
    const s = snap(
      [d("d1", "Nulo", null), d("d2", "Ok", 1_000)],
      [p("i2", "d2", 1, "2026-12-10", 1_000)],
    );
    const sum = run(s);
    expect(sum.kind).toBe("partial");
    const t = text(sum);
    expect(
      t.startsWith(
        "ATENÇÃO: subtotal parcial comprovado. NÃO é o total a cobrar",
      ),
    ).toBe(true);
    expect(t).toContain("Subtotal parcial confirmado do período R$ 10,00");
    expect(t).not.toContain("Total confirmado");
    expect(t).not.toContain("null");
    expect(text(sum, "en")).toContain("WARNING: proven partial subtotal");
  });

  it("neutraliza marcadores e quebras de linha na descrição", () => {
    const s = snap(
      [d("d1", "Item *negrito*\nlinha dois", 1_000)],
      [p("i1", "d1", 1, "2026-12-10", 1_000)],
    );
    expect(text(run(s), "pt-BR", "whatsapp")).toContain(
      "• Item negrito linha dois — R$ 10,00",
    );
    expect(text(run(s))).toContain("Item *negrito* linha dois");
  });
});

describe("copyText", () => {
  it("confirma sucesso somente após o clipboard resolver", async () => {
    let written = "";
    const nav = {
      clipboard: { writeText: async (t: string) => void (written = t) },
    };
    expect(await copyText("abc", nav)).toBe("copied");
    expect(written).toBe("abc");
  });
  it("trata negação e indisponibilidade", async () => {
    expect(
      await copyText("x", {
        clipboard: { writeText: () => Promise.reject(new Error("NotAllowed")) },
      }),
    ).toBe("denied");
    expect(await copyText("x", { clipboard: {} })).toBe("unavailable");
    expect(await copyText("x", {})).toBe("unavailable");
    expect(await copyText("x", undefined)).toBe("unavailable");
  });
});
