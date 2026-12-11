import { describe, expect, it } from "vitest";
import { describeCaughtError, reportCaughtError } from "../caught-error";

describe("registro sanitizado de erro capturado (F04)", () => {
  const marker = "SEGREDO-R$ 123,45 PES-9";
  it("não inclui mensagem, pilha nem valores no registro", () => {
    const err = new Error(marker);
    const out: string[] = [];
    reportCaughtError(err, (m) => out.push(m));
    expect(out).toHaveLength(1);
    expect(out[0]).not.toContain(marker);
    expect(out[0]).not.toContain("at ");
    expect(out[0]).toContain("Error");
  });
  it("aceita valores não-Error e nome malicioso", () => {
    expect(describeCaughtError(marker)).not.toContain(marker);
    const e = new Error("x");
    e.name = marker;
    expect(describeCaughtError(e)).not.toContain(marker);
  });
  it("não suprime a exceção original", () => {
    const err = new Error(marker);
    reportCaughtError(err, () => undefined);
    expect(err.message).toBe(marker);
  });
});
