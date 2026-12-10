import { describe, expect, it } from "vitest";
import { ExportError } from "../lab/lab-export";
import { assertInputsSatisfyValidations } from "../lab/lab-export-validations";
import {
  buildStructureManifest,
  type SheetStructure,
  type ValidationSpec,
} from "../lab/lab-manifest";
import { allocate } from "../lab/lab-model-kit";
import { validateModel } from "../lab/lab-model-validate";
import { generateLab } from "../lab/lab-seeds";

const contract = buildStructureManifest().sheets;
const list = (
  column: string,
  values: string[],
  extra: Partial<ValidationSpec> = {},
): ValidationSpec => ({
  column,
  condition: "ONE_OF_LIST",
  values,
  strict: true,
  range: "2:1500",
  ...extra,
});
const range = (column: string, target: string): ValidationSpec => ({
  column,
  condition: "ONE_OF_RANGE",
  values: [target],
  strict: true,
  range: "2:1500",
});
const observed = (rules: Record<string, ValidationSpec[]>): SheetStructure[] =>
  contract.map((s) => ({ ...s, validations: rules[s.name] ?? [] }));
const run = (rules: Record<string, ValidationSpec[]>, tables = lab.tables) => {
  try {
    assertInputsSatisfyValidations(contract, observed(rules), tables);
  } catch (error) {
    expect(error).toBeInstanceOf(ExportError);
    return error as ExportError;
  }
  return null;
};
const lab = generateLab("complete", { seed: 1 });

/** Vocabulários estruturais (categorias) das validações observadas, sem dados de células. */
const observedRules: Record<string, ValidationSpec[]> = {
  "Grupos de dívidas": [list("D", ["Consolidado", "Informativo"])],
  Acordos: [
    list("D", [
      "Sem acordo",
      "Pagamento único",
      "Parcelamento fixo",
      "Pagamento flexível",
    ]),
    list("E", ["Ativo", "Substituído", "Encerrado"]),
    list("H", ["Exata", "Aproximada", "Somente mês", "Indefinida"]),
    list("N", ["Dívida", "Grupo"]),
  ],
  Parcelas: [
    list("H", ["Ativa", "Substituída", "Cancelada"]),
    list("P", ["Exata", "Aproximada", "Somente mês"]),
  ],
  "Contas a pagar": [
    range("B", "=Pessoas!$A$2:$A$1500"),
    list("N", ["Exata", "Aproximada", "Somente mês", "Indefinida"]),
  ],
  Pagamentos: [range("B", "='Contas a pagar'!$A$2:$A$1500")],
  "Eventos e viagens": [
    list("D", [
      "Planejamento",
      "Em andamento",
      "Em conferência",
      "Acerto definido",
      "Aguardando quitação",
      "Quitado",
      "Cancelado",
    ]),
    range("L", "=Pessoas!$A$2:$A$1500"),
  ],
  Participantes: [
    range("B", "='Eventos e viagens'!$A$2:$A$1500"),
    range("C", "=Pessoas!$A$2:$A$1500"),
  ],
  "Despesas compartilhadas": [
    range("B", "='Eventos e viagens'!$A$2:$A$1500"),
    range("F", "=Pessoas!$A$2:$A$1500"),
    list("P", ["Despesa", "Estorno"]),
  ],
  Rateios: [
    range("B", "='Despesas compartilhadas'!$A$2:$A$1500"),
    list("D", ["Peso", "Valor fixo"]),
  ],
  "Acertos financeiros": [
    list("F", ["Definido", "Transferência"]),
    list("G", ["Ativo", "Cancelado"]),
  ],
};

describe("preflight das validações observadas × entradas fictícias (F13)", () => {
  it("complete seed 1 respeita os vocabulários e referências observados", () => {
    expect(run(observedRules)).toBeNull();
    for (const seed of [1, 2, 3, 42])
      expect(
        run(observedRules, generateLab("complete", { seed }).tables),
      ).toBeNull();
  });
  it("valor fora da lista estrita bloqueia, com local sanitizado e sem o valor", () => {
    const error = run({ Rateios: [list("D", ["Peso"])] });
    expect(error?.code).toBe("input_validation_violation");
    expect(error?.detail).toMatch(/^Rateios!D \(\d+ células, 1ª linha 2\)$/);
    expect(error?.detail).not.toContain("Valor fixo");
  });
  it("referência inexistente em ONE_OF_RANGE bloqueia", () => {
    const error = run({ Rateios: [range("C", "=Pessoas!$A$2:$A$3")] });
    expect(error?.code).toBe("input_validation_violation");
  });
  it("regra não estrita só avisa; condição, intervalo ou referência desconhecidos falham fechado", () => {
    expect(run({ Rateios: [list("D", ["X"], { strict: false })] })).toBeNull();
    for (const rule of [
      { ...list("D", ["Peso"]), condition: "NUMBER_GREATER" },
      list("D", ["Peso"], { range: null }),
      range("B", "=Dashboard!$Z$2:$Z$1000"),
      range("B", "='Despesas compartilhadas'!$J$2:$J$1500"),
    ])
      expect(run({ Rateios: [rule] })?.code).toBe(
        "input_validation_unverifiable",
      );
  });
  it("regras fora de colunas de entrada ou de abas de apresentação não são avaliadas", () => {
    expect(run({ Dashboard: [list("B", ["Nada"])] })).toBeNull();
  });
});

describe("pré-requisitos das fórmulas de conciliação (F13)", () => {
  it("allocate preserva a alocação original explícita (resto aos primeiros)", () => {
    expect(allocate(10_001, 4)).toEqual([2501, 2500, 2500, 2500]);
    expect(allocate(-10_001, 4)).toEqual([-2501, -2500, -2500, -2500]);
    expect(allocate(100, 3)).toEqual([34, 33, 33]);
  });
  it("a projeção de Rateios reproduz as partes explícitas pela fórmula de Rateios!G", () => {
    // Emulação de Rateios!G em centavos inteiros (ROUND half away from zero).
    const round = (num: number, den: number) => Math.floor(num / den + 0.5);
    for (const seed of [1, 2, 3, 42]) {
      const { tables, model } = generateLab("complete", { seed });
      const rows = tables["Rateios"].slice(1);
      for (const x of model.events.flatMap((e) => e.expenses)) {
        const mine = rows.filter((r) => r[1] === x.id);
        const explicit = x.shares;
        expect(new Set(mine.map((r) => r[3])).size).toBe(1);
        const sign = x.cents < 0 ? -1 : 1;
        let got: number[];
        if (mine[0][3] === "Valor fixo")
          got = mine.map((r) => sign * Math.round(Number(r[4]) * 100));
        else {
          const w = mine.map((r) => Number(r[4]));
          const peso = w.reduce((a, b) => a + b, 0);
          let cum = 0;
          got = w.map((v) => {
            const prev = round(Math.abs(x.cents) * cum, peso);
            cum += v;
            return sign * (round(Math.abs(x.cents) * cum, peso) - prev);
          });
        }
        expect(got).toEqual(explicit);
        expect(mine.every((r) => Number(r[4]) > 0)).toBe(true);
      }
    }
  });
  it("estorno guarda o valor original positivo (Despesas!J aplica o sinal) e o modelo exige isso", () => {
    const expenses = generateLab("complete", { seed: 1 }).model.events.flatMap(
      (e) => e.expenses,
    );
    const reversals = expenses.filter((x) => x.kind === "Estorno");
    expect(reversals.length).toBeGreaterThan(0);
    for (const x of reversals) {
      expect(x.originalAmount).toBeGreaterThan(0);
      expect(x.cents).toBeLessThan(0);
    }
    const model = structuredClone(generateLab("complete", { seed: 1 }).model);
    const bad = model.events
      .flatMap((e) => e.expenses)
      .find((x) => x.kind === "Estorno")!;
    bad.originalAmount = -bad.originalAmount;
    expect(() => validateModel(model)).toThrow(/reversal_amount/);
  });
});
