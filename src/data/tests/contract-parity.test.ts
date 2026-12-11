import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { entityContracts, referenceLinks } from "../sheets/contract";
import { snapshotFromTables } from "../fixture-data-source";
import { sheetSchemas } from "../sheets/schema";
import { monthBasisVocabulary } from "../sheets/vocabulary";
import { affectedSheets } from "../../domain/availability";

type Tables = Record<string, unknown[][]>;
const fixture = (): Tables =>
  structuredClone(
    (
      JSON.parse(
        readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
      ) as { sheets: Tables }
    ).sheets,
  );
const schema = (key: string) => sheetSchemas.find((s) => s.key === key)!;

/** Linhas válidas mínimas para abas sem registros na fixture sintética. */
const seeds: Record<string, (string | number)[]> = {
  settlements: ["s1", "e1", "p1", "p2", 10, "Definido", "Ativo"],
  history: ["h1", "", "", "d1"],
};
function row(tables: Tables, key: string): unknown[] {
  const table = tables[schema(key).name];
  if (table.length < 2) {
    const blank: unknown[] = schema(key).headers.map(() => "");
    seeds[key].forEach((value, i) => (blank[i] = value));
    table.push(blank);
  }
  return table[1];
}
function partial(tables: Tables) {
  return assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
}
/** Aplica a mutação e informa se cada caminho a rejeita. */
function verdict(mutate: (tables: Tables) => void) {
  const tables = fixture();
  mutate(tables);
  let full = false;
  try {
    snapshotFromTables(tables); // ponto de entrada real da fixture
  } catch {
    full = true;
  }
  const result = partial(tables);
  return {
    full,
    unavailable: affectedSheets(result.availability),
    categories: (result.availability?.diagnostics ?? []).map(
      (item) => item.category,
    ),
  };
}

describe("contrato por entidade (#161)", () => {
  it("declara as 14 abas com colunas coerentes e sem duplicidade", () => {
    expect(entityContracts).toHaveLength(14);
    for (const entity of entityContracts) {
      const columns = entity.fields.map((f) => f.column);
      expect(new Set(columns).size).toBe(columns.length);
      expect(columns[0]).toBe(0);
      expect(entity.fields[0].property).toBe("id");
      expect(Math.max(...columns)).toBeLessThan(entity.headers.length);
      const last = entity.end.charCodeAt(0) - 64;
      expect(entity.headers).toHaveLength(last);
      const properties = entity.fields.map((f) => f.property);
      expect(new Set(properties).size).toBe(properties.length);
      expect(new Set(entity.headers).size).toBe(entity.headers.length);
    }
  });
  it("campos monetários seguem a nomenclatura de centavos inteiros", () => {
    for (const entity of entityContracts)
      for (const spec of entity.fields.filter((f) => f.type === "cents"))
        expect(spec.property).toMatch(/Cents$/);
  });
  it("mantém aliases comprovados somente onde documentados", () => {
    const withAliases = entityContracts.flatMap((e) =>
      e.fields.filter((f) => f.aliases).map((f) => `${e.key}.${f.property}`),
    );
    expect(withAliases).toEqual(["receipts.installmentId"]);
  });
  it("preserva vocabulários distintos por entidade", () => {
    const receipts = entityContracts
      .find((e) => e.key === "receipts")!
      .fields.find((f) => f.property === "monthBasis")!.vocabulary!;
    const payments = entityContracts
      .find((e) => e.key === "payments")!
      .fields.find((f) => f.property === "monthBasis")!.vocabulary!;
    expect(receipts.values).toBe(monthBasisVocabulary.receipts);
    expect(payments.values).toBe(monthBasisVocabulary.payments);
    expect(receipts.values).not.toEqual(payments.values);
  });
  it("mantém as referências documentadas (oráculo independente do contrato)", () => {
    // Lista escrita à mão a partir de docs/data/schema-google-sheets.md; * = obrigatória.
    const expected = [
      "debts.personId*>people",
      "debts.groupId>debtGroups",
      "debts.eventSettlementId>settlements",
      "debtGroups.personId*>people",
      "debtGroups.activeAgreementId>agreements",
      "installments.debtId*>debts",
      "installments.personId*>people",
      "installments.groupId>debtGroups",
      "installments.agreementId>agreements",
      "receipts.debtId*>debts",
      "receipts.installmentId>installments",
      "receipts.personId*>people",
      "receipts.groupId>debtGroups",
      "payables.creditorId*>people",
      "payables.eventId>events",
      "payables.settlementId>settlements",
      "payments.payableId*>payables",
      "payments.personId*>people",
      "payments.settlementId>settlements",
      "events.ownerId*>people",
      "participants.eventId*>events",
      "participants.personId*>people",
      "expenses.eventId*>events",
      "expenses.payerId*>people",
      "expenses.reversalId>expenses",
      "splits.expenseId*>expenses",
      "splits.personId*>people",
      "splits.eventId*>events",
      "settlements.eventId*>events",
      "settlements.debtorId*>people",
      "settlements.creditorId*>people",
      "settlements.parentId>settlements",
    ];
    const actual = referenceLinks.map(
      (l) => `${l.from}.${l.field}${l.required ? "*" : ""}>${l.to}`,
    );
    expect([...actual].sort()).toEqual([...expected].sort());
  });
  it("referências apontam para entidades existentes do contrato", () => {
    const keys = new Set(entityContracts.map((e) => e.key));
    expect(referenceLinks.length).toBeGreaterThan(25);
    for (const link of referenceLinks) {
      expect(keys.has(link.from)).toBe(true);
      expect(keys.has(link.to)).toBe(true);
    }
  });
});

describe("paridade entre validação integral e parcial", () => {
  it("aceita a fixture sintética nos dois caminhos", () => {
    expect(verdict(() => undefined)).toEqual({
      full: false,
      unavailable: [],
      categories: [],
    });
  });
  for (const link of referenceLinks) {
    it(`rejeita referência inexistente em ${link.from}.${link.field}`, () => {
      const result = verdict((tables) => {
        row(tables, link.from)[link.column] = "ZZZ-inexistente";
      });
      expect(result.full).toBe(true);
      expect(result.unavailable).toContain(link.from);
      expect(result.categories).toContain("invalid_reference");
    });
    if (link.required)
      it(`rejeita vazio em ${link.from}.${link.field} (obrigatória)`, () => {
        const result = verdict((tables) => {
          row(tables, link.from)[link.column] = "";
        });
        expect(result.full).toBe(true);
        expect(result.unavailable).toContain(link.from);
      });
  }
  const cases: [string, string, number, unknown][] = [
    [
      "base de mês desconhecida em Recebimentos",
      "receipts",
      12,
      "Competência da conta",
    ],
    ["base de mês com caixa diferente", "receipts", 12, "data real"],
    [
      "base de mês desconhecida em Pagamentos",
      "payments",
      10,
      "Competência da parcela",
    ],
    ["tipo de acerto desconhecido", "settlements", 5, "Parcial"],
    ["estado de acerto desconhecido", "settlements", 6, "Pendente"],
    ["escopo de acordo desconhecido", "agreements", 13, "Pessoa"],
    ["escopo de acordo vazio", "agreements", 13, ""],
  ];
  for (const [name, key, column, value] of cases)
    it(`rejeita ${name}`, () => {
      const result = verdict((tables) => {
        row(tables, key)[column] = value;
      });
      expect(result.full).toBe(true);
      expect(result.unavailable).toContain(key);
      expect(result.categories).toContain("invalid_value");
    });
  it("rejeita saldo de participante divergente", () => {
    const result = verdict((tables) => {
      const r = row(tables, "participants");
      [r[5], r[6], r[7], r[8], r[9]] = [10, 5, 0, 0, 99];
    });
    expect(result.full).toBe(true);
    expect(result.categories).toContain("balance_mismatch");
  });
  it("rejeita soma de rateios diferente da despesa sem fabricar total", () => {
    const result = verdict((tables) => {
      row(tables, "expenses")[9] = 100;
      row(tables, "splits")[6] = 40;
    });
    expect(result.full).toBe(true);
    expect(result.categories).toContain("total_mismatch");
  });
  it("rejeita recebimento cuja parcela pertence a outra dívida", () => {
    const result = verdict((tables) => {
      row(tables, "installments")[1] = "d1";
      row(tables, "receipts")[1] = "d1";
      const debts = tables["Dívidas"];
      const other = [...debts[1]];
      other[0] = "d2";
      debts.push(other);
      row(tables, "receipts")[1] = "d2";
    });
    expect(result.full).toBe(true);
    expect(result.categories).toContain("relationship_mismatch");
  });
});

describe("regressão F1: fixture e produção compartilham a leitura", () => {
  it("rejeita grupo inexistente em coluna reordenada nos dois pontos de entrada", () => {
    const tables = fixture();
    const table = tables["Recebimentos"];
    table.forEach((r, i) => r.unshift(i === 0 ? "Coluna extra" : "x"));
    const index = table[0].indexOf("ID grupo (auto)");
    table[1][index] = "ZZZ-inexistente";
    expect(() => snapshotFromTables(tables)).toThrow(
      "Invalid reference: receipts group",
    );
    const result = partial(tables);
    expect(affectedSheets(result.availability)).toContain("receipts");
    expect(result.availability?.diagnostics[0].category).toBe(
      "invalid_reference",
    );
  });
  it("mantém a política: fixture lança, produção exclui só as ocorrências duplicadas", () => {
    const tables = fixture();
    tables["Pessoas"][1][0] = tables["Pessoas"][2][0];
    expect(() => snapshotFromTables(tables)).toThrow("duplicate_id");
    expect(affectedSheets(partial(tables).availability)).toContain("people");
  });
});

describe("entradas ambíguas e conversores", () => {
  const bad: [string, string, number, unknown][] = [
    ["data não ISO", "debts", 6, "31/12/2024"],
    ["data impossível", "debts", 6, "2024-02-30"],
    ["centavos fracionários", "debts", 7, 10.005],
    ["valor monetário como texto", "debts", 7, "10,00"],
    ["mês de referência inválido", "receipts", 11, "2024-13"],
    ["número como texto", "agreements", 2, "1"],
  ];
  for (const [name, key, column, value] of bad)
    it(`bloqueia a aba com ${name}, sem registro parcial`, () => {
      const tables = fixture();
      row(tables, key)[column] = value;
      const result = partial(tables);
      expect(affectedSheets(result.availability)).toContain(key);
      expect(result[key as "debts"]).toEqual([]);
    });
  it("preserva data ausente e competência como valores explícitos, sem inventar", () => {
    const tables = fixture();
    const debt = row(tables, "debts");
    debt[6] = "";
    row(tables, "receipts")[11] = "";
    const result = partial(tables);
    expect(affectedSheets(result.availability)).toEqual([]);
    expect(result.debts[0].originDate).toBeNull();
    expect(result.receipts[0].referenceMonth).toBeNull();
  });
  it("converte colunas automáticas e centavos inteiros sem arredondar valor ambíguo", () => {
    const tables = fixture();
    row(tables, "debts")[7] = 0.1 + 0.2;
    const result = partial(tables);
    expect(result.debts[0].originalCents).toBe(30);
  });
});
