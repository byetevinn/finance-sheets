import { describe, expect, it } from "vitest";
import { buildDebtSummary } from "../copy/debt-summary-model";
import { formatDebtSummary } from "../copy/debt-summary-format";
import { generateCopyText } from "../copy/copy-text";
import {
  PRESETS,
  clearCustomOptions,
  loadCustomOptions,
  saveCustomOptions,
  type CopyOptions,
} from "../copy/copy-options";
import { planProgress } from "../copy/plan-progress";
import { d, p, snap, TODAY } from "./debt-summary-fixture";

/** 8 installments: 1–3 paid, 4 partial (R$40 of R$100 received), 5–8 open. */
const plan = Array.from({ length: 8 }, (_, k) => {
  const n = k + 1;
  const paid = n <= 3;
  const partial = n === 4;
  return p(
    `i${n}`,
    "d1",
    n,
    `2026-${String(9 + k > 12 ? 9 + k - 12 : 9 + k).padStart(2, "0")}-10`.replace(
      /^2026-0([1-4])/,
      "2027-0$1",
    ),
    paid ? 0 : partial ? 6_000 : 10_000,
    {
      expectedCents: 10_000,
      receivedCents: paid ? 10_000 : partial ? 4_000 : 0,
    },
  );
});
const s = snap([d("d1", "Equipamento", 46_000)], plan);
const summary = (kind: "thisMonth" | "all" | "next" = "thisMonth") =>
  buildDebtSummary(s, "pa", { kind }, TODAY, false);
const plans = new Map([["d1", planProgress(s, "d1")]]);
const WA = PRESETS.month.options;
const gen = (
  kind: "thisMonth" | "all" | "next",
  o: Partial<CopyOptions> = {},
  locale: "pt-BR" | "en" = "pt-BR",
) => generateCopyText(summary(kind), locale, { ...WA, ...o }, plans, TODAY);

describe("progresso do plano (provado, nunca por ordinal)", () => {
  it("conta quitadas, parciais e abertas pelos saldos e reconcilia em centavos", () => {
    expect(planProgress(s, "d1")).toEqual({
      total: 8,
      paid: 3,
      partial: 1,
      open: 4,
      originalCents: 80_000,
      paidCents: 34_000,
      remainingCents: 46_000,
    });
  });
  it("sem prova: parcela ausente, números não contíguos ou linha que não fecha", () => {
    const gap = snap(
      [d("d1", "X", 20_000)],
      [plan[0], plan[2]].map((x) => ({ ...x })),
    );
    expect(planProgress(gap, "d1")).toBeNull();
    const bad = snap(
      [d("d1", "X", 20_000)],
      [
        p("a", "d1", 1, "2027-01-10", 10_000, {
          expectedCents: 10_000,
          receivedCents: 5_000,
        }),
        p("b", "d1", 2, "2027-02-10", 10_000),
      ],
    );
    expect(planProgress(bad, "d1")).toBeNull();
    const one = snap(
      [d("d1", "X", 10_000)],
      [p("a", "d1", 1, "2027-01-10", 10_000)],
    );
    expect(planProgress(one, "d1")).toBeNull();
  });
});

describe("atalho mensal e títulos dinâmicos", () => {
  it("Pendências deste mês: resumido, WhatsApp, uma linha por dívida, emojis, sem outras", () => {
    expect(PRESETS.month).toMatchObject({
      period: "thisMonth",
      includeOthers: false,
      options: {
        detail: "concise",
        group: "debt",
        format: "whatsapp",
        emojis: true,
      },
    });
    const text = gen("thisMonth");
    expect(text.split("\n")[0]).toBe("*📌 Pendências do mês*");
    expect(text).toContain("Pessoa Exemplo — Dezembro de 2026");
    expect(text).toContain("• Equipamento — R$ 60,00 (parcela 4/8)");
    expect(text).toMatch(/\*💰 Total confirmado do período R\$ 60,00\*/);
  });
  it("títulos de próximos e tudo em aberto com data de referência", () => {
    expect(gen("next")).toContain(
      "*📌 Próximos pagamentos*\nPessoa Exemplo — posição em 08/12/2026",
    );
    expect(gen("all", {}, "en")).toContain(
      "*📌 Open balances*\nPessoa Exemplo — as of 2026-12-08",
    );
  });
});

describe("compactação e reconciliação", () => {
  it("intervalo consecutivo equivalente vira uma faixa; valor diferente não é equiparado", () => {
    const text = gen("all", { showDue: false });
    expect(text).toContain(
      "• Equipamento — R$ 460,00 (parcela 4/8; parcelas 5–8/8 R$ 100,00 cada)",
    );
    expect(text).toContain("Total em aberto (todos os saldos) R$ 460,00");
  });
  it("o total do texto é o saldo da dívida (centavos) e a soma das linhas", () => {
    const sm = summary("all");
    expect(sm.combinedCents).toBe(46_000);
    expect(gen("all")).toContain("R$ 460,00");
  });
  it("progresso só quando provado: 3 de 8 pagas, 1 parcial e valores pagos", () => {
    expect(gen("thisMonth", { showProgress: true })).toContain(
      "3 de 8 parcelas pagas, 1 parcial, pago R$ 340,00 de R$ 800,00",
    );
    const noPlan = new Map<string, null>([["d1", null]]);
    expect(
      generateCopyText(
        summary(),
        "pt-BR",
        { ...WA, showProgress: true },
        noPlan,
        TODAY,
      ),
    ).not.toMatch(/parcelas pagas|\/8/);
  });
  it("sem plano provado nunca mostra x/y", () => {
    const noPlan = new Map<string, null>([["d1", null]]);
    const text = generateCopyText(summary("all"), "pt-BR", WA, noPlan, TODAY);
    expect(text).not.toMatch(/\d\/8/);
  });
});

describe("agrupamento, detalhe e formato", () => {
  it("detalhado lista cada parcela; por situação e por mês trazem seções", () => {
    const detailed = gen("all", { detail: "detailed", showDue: true });
    expect(detailed).toContain(
      "  - R$ 100,00 (confirmado, parcela 5/8, venc. 10/01/2027)",
    );
    expect(gen("all", { group: "status" })).toContain("*Confirmado*");
    expect(gen("all", { group: "month" })).toContain("*Janeiro de 2027*");
  });
  it("detalhado por mês sem extras é exatamente o gerador original", () => {
    const o: CopyOptions = {
      detail: "detailed",
      group: "month",
      format: "whatsapp",
      showDue: true,
      showProgress: false,
      emojis: false,
    };
    expect(generateCopyText(summary("all"), "pt-BR", o, plans, TODAY)).toBe(
      formatDebtSummary(summary("all"), "pt-BR", "whatsapp"),
    );
  });
  it("texto simples não tem emoji nem marcadores; WhatsApp remove marcadores do nome", () => {
    const plain = gen("thisMonth", { format: "plain" });
    expect(plain).not.toContain("*");
    for (const e of ["📌", "💰", "⚠"]) expect(plain).not.toContain(e);
    const star = snap(
      [d("d1", "Dív*ida_x", 5_000)],
      [p("i", "d1", 1, "2026-12-20", 5_000)],
    );
    const t = generateCopyText(
      buildDebtSummary(star, "pa", { kind: "thisMonth" }, TODAY, false),
      "pt-BR",
      WA,
      new Map(),
      TODAY,
    );
    expect(t).toContain("• Dívidax — R$ 50,00");
  });
  it("outras pendências ficam fora por padrão e separadas por natureza quando incluídas", () => {
    const mixed = snap(
      [d("d1", "Atual", 10_000), d("d2", "Atrasada", 5_000)],
      [
        p("i1", "d1", 1, "2026-12-20", 10_000),
        p("i2", "d2", 1, "2026-10-01", 5_000),
      ],
    );
    const off = buildDebtSummary(
      mixed,
      "pa",
      { kind: "thisMonth" },
      TODAY,
      false,
    );
    const on = buildDebtSummary(
      mixed,
      "pa",
      { kind: "thisMonth" },
      TODAY,
      true,
    );
    const none = new Map();
    expect(generateCopyText(off, "pt-BR", WA, none, TODAY)).not.toContain(
      "Atrasada",
    );
    const t = generateCopyText(on, "pt-BR", WA, none, TODAY);
    expect(t).toContain("• Atrasada — R$ 50,00 (em atraso)");
    expect(t).toContain("Total combinado (em atraso + confirmado) R$ 150,00");
  });
  it("resumo parcial mantém o aviso e rótulos de subtotal parcial", () => {
    const bad = snap(
      [d("d1", "Ok", 10_000), d("d2", "Quebrada", null)],
      [p("i1", "d1", 1, "2026-12-20", 10_000)],
    );
    const sm = buildDebtSummary(bad, "pa", { kind: "thisMonth" }, TODAY, false);
    expect(sm.copyable).toBe(false);
    expect(generateCopyText(sm, "pt-BR", WA, new Map(), TODAY)).toMatch(
      /ATENÇÃO.*\n[\s\S]*Subtotal parcial/,
    );
  });
});

describe("preferências: só apresentação, opt-in", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return {
      m,
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };
  it("grava exatamente seis campos e nunca nome, id, valor ou texto", () => {
    const store = mem();
    saveCustomOptions(store, { ...WA, detail: "detailed", showProgress: true });
    const raw = store.m.get("fs.copyPrefs") as string;
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual([
      "detail",
      "emojis",
      "format",
      "group",
      "showDue",
      "showProgress",
    ]);
    expect(raw).not.toMatch(/Pessoa|Equipamento|R\$|pa|d1/);
    expect(loadCustomOptions(store)?.detail).toBe("detailed");
    clearCustomOptions(store);
    expect(loadCustomOptions(store)).toBeNull();
  });
  it("valores inválidos são ignorados e o preset fixo não muda", () => {
    const store = mem();
    store.setItem("fs.copyPrefs", '{"detail":"x","personName":"Fulano"}');
    expect(loadCustomOptions(store)).toBeNull();
    saveCustomOptions(store, { ...WA, detail: "detailed", format: "plain" });
    expect(PRESETS.month.options).toMatchObject({
      detail: "concise",
      format: "whatsapp",
      emojis: true,
    });
  });
});
