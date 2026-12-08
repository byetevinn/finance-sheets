import { describe, expect, it } from "vitest";
import { copyText } from "../copy/copy-clipboard";
import { buildDebtSummary } from "../copy/debt-summary-model";
import {
  formatDebtSummary,
  formatNumericDate,
} from "../copy/debt-summary-format";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

const december = snap(
  [
    d("d1", "Parcela de equipamento", 35_000),
    d("d2", "Despesa compartilhada", 8_550),
    d("d3", "Compra de acessórios", 12_000),
  ],
  [
    p("i1", "d1", 1, "2026-12-05", 35_000),
    p("i2", "d2", 1, "2026-12-20", 8_550),
    p("i3", "d3", 1, "2026-12-28", 12_000),
  ],
);
const run = (
  s = december,
  period: Parameters<typeof buildDebtSummary>[2] = { kind: "thisMonth" },
) => buildDebtSummary(s, "pa", period, TODAY);

describe("formatação do resumo", () => {
  it("texto puro em PT-BR com mês, itens, vencimento e total", () => {
    const text = formatDebtSummary(run(), "pt-BR", "plain");
    expect(text).toBe(
      [
        "Pessoa Exemplo",
        [
          "Dezembro de 2026",
          "- Parcela de equipamento — R$ 350,00 (venc. 05/12/2026)",
          "- Despesa compartilhada — R$ 85,50 (venc. 20/12/2026)",
          "- Compra de acessórios — R$ 120,00 (venc. 28/12/2026)",
        ].join("\n"),
        "Total em aberto no período R$ 555,50",
      ].join("\n\n"),
    );
    expect(text).not.toContain("*");
  });

  it("WhatsApp usa asteriscos para negrito, bullets e sem saudação", () => {
    const text = formatDebtSummary(run(), "pt-BR", "whatsapp");
    expect(text).toContain("*Pessoa Exemplo*");
    expect(text).toContain("*Dezembro de 2026*");
    expect(text).toContain("• Parcela de equipamento — R$ 350,00");
    expect(text).toContain("*Total em aberto no período R$ 555,50*");
    expect(text).not.toMatch(/olá|bom dia|cobran|pague|please/i);
  });

  it("inglês usa datas ISO e rótulos localizados", () => {
    const text = formatDebtSummary(run(), "en", "plain");
    expect(text).toContain("December 2026");
    expect(text).toContain("(due 2026-12-05)");
    expect(text).toContain("Total outstanding in the period R$555.50");
    expect(formatNumericDate("2026-12-05", "pt-BR")).toBe("05/12/2026");
    expect(formatNumericDate("2026-12-05", "en")).toBe("2026-12-05");
  });

  it("vários meses mostram subtotais e cronologia; seções extras e número de parcela", () => {
    const s = snap(
      [
        d("d1", "Plano", 50_000),
        d("d2", "Atrasada", 9_000),
        d("d3", "Aprox", 4_000),
        d("d4", "Livre", 1_000, { undatedCents: 1_000 }),
      ],
      [
        p("i1", "d1", 1, "2026-12-10", 25_000),
        p("i2", "d1", 2, "2027-01-10", 25_000),
        p("i3", "d2", 1, "2026-09-10", 9_000),
        p("i4", "d3", 1, "2027-02-15", 4_000, { datePrecision: "approximate" }),
      ],
    );
    const text = formatDebtSummary(run(s, { kind: "all" }), "pt-BR", "plain");
    const order = [
      "Atraso anterior",
      "Dezembro de 2026",
      "Janeiro de 2027",
      "Data aproximada",
      "Sem prazo",
      "Total em aberto",
    ].map((x) => text.indexOf(x));
    expect(order.every((n) => n >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).toContain("Subtotal: R$ 250,00");
    expect(text).toContain("(parcela 1, venc. 10/12/2026)");
    expect(text).toContain("venc. aprox. 15/02/2027");
    expect(text).toContain("Total em aberto no período R$ 640,00");
  });

  it("neutraliza marcadores e quebras de linha na descrição", () => {
    const s = snap(
      [d("d1", "Item *negrito*\nlinha dois", 1_000)],
      [p("i1", "d1", 1, "2026-12-10", 1_000)],
    );
    const wa = formatDebtSummary(run(s), "pt-BR", "whatsapp");
    expect(wa).toContain("• Item negrito linha dois — R$ 10,00");
    expect(formatDebtSummary(run(s), "pt-BR", "plain")).toContain(
      "Item *negrito* linha dois",
    );
  });

  it("total parcial é declarado no texto e o desconhecido não vira total completo", () => {
    const s = snap(
      [d("d1", "Nulo", null), d("d2", "Ok", 1_000)],
      [p("i2", "d2", 1, "2026-12-10", 1_000)],
    );
    const text = formatDebtSummary(run(s), "pt-BR", "plain");
    expect(text).toContain("total parcial");
    expect(text).not.toContain("null");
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
