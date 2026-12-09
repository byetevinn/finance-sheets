import { describe, expect, it } from "vitest";
import {
  compareNullable,
  groupRows,
  inCentsRange,
  parseCents,
  textMatches,
} from "../list-model";

describe("list-model", () => {
  it("parseCents aceita formatos brasileiros e ISO; vazio/inválido é null (nunca zero)", () => {
    expect(parseCents("1.234,56")).toBe(123_456);
    expect(parseCents("1234.56")).toBe(123_456);
    expect(parseCents("50")).toBe(5_000);
    expect(parseCents("50,5")).toBe(5_050);
    expect(parseCents("1.000")).toBe(100_000);
    expect(parseCents("R$ 10,00")).toBe(1_000);
    expect(parseCents("")).toBeNull();
    expect(parseCents("abc")).toBeNull();
    expect(parseCents("0")).toBe(0);
  });

  it("faixa de valor exclui saldo desconhecido quando há limite", () => {
    expect(inCentsRange(null, null, null)).toBe(true);
    expect(inCentsRange(null, 0, null)).toBe(false);
    expect(inCentsRange(100, 100, 100)).toBe(true);
    expect(inCentsRange(99, 100, null)).toBe(false);
    expect(inCentsRange(101, null, 100)).toBe(false);
  });

  it("busca ignora acento e caixa e exige todas as palavras", () => {
    expect(
      textMatches("emprestimo ana", ["Empréstimo fictício", "Ana Exemplo"]),
    ).toBe(true);
    expect(textMatches("emprestimo bruno", ["Empréstimo", "Ana"])).toBe(false);
    expect(textMatches("  ", ["x"])).toBe(true);
  });

  it("ordenação com nulos sempre por último", () => {
    const xs: (number | null)[] = [3, null, 1, 2];
    expect([...xs].sort((a, b) => compareNullable(a, b, "asc"))).toEqual([
      1,
      2,
      3,
      null,
    ]);
    expect([...xs].sort((a, b) => compareNullable(a, b, "desc"))).toEqual([
      3,
      2,
      1,
      null,
    ]);
  });

  it("agrupamento mantém ordem e cada linha em um único grupo", () => {
    const rows = ["a1", "b1", "a2"];
    const g = groupRows(rows, (r) => ({ key: r[0], label: r[0] }));
    expect(g.map((x) => x.rows)).toEqual([["a1", "a2"], ["b1"]]);
    expect(g.flatMap((x) => x.rows).sort()).toEqual([...rows].sort());
  });
});
