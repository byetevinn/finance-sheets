import { describe, expect, it } from "vitest";
import { neutralizeSensitive } from "../list-model";

describe("valores ocultos neutralizam filtro monetário e ordenação por saldo", () => {
  const f = { min: "10", max: "99", q: "x" };
  it("oculto: zera faixa, troca sort, preserva o resto", () => {
    const r = neutralizeSensitive(f, "balance", true, "due");
    expect(r.filters).toEqual({ min: "", max: "", q: "x" });
    expect(r.sort).toBe("due");
    expect(neutralizeSensitive(f, "name", true, "due").sort).toBe("name");
  });
  it("visível: inalterado", () => {
    const r = neutralizeSensitive(f, "balance", false, "due");
    expect(r.filters).toBe(f);
    expect(r.sort).toBe("balance");
  });
});
