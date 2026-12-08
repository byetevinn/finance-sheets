import { describe, expect, it } from "vitest";
import { installmentDetail } from "../lib/installment-detail";

describe("installmentDetail", () => {
  it("omite o detalhe em pagamento único ou sem contagem", () => {
    expect(installmentDetail(null, null)).toEqual({ kind: "none" });
    expect(installmentDetail(1, null)).toEqual({ kind: "none" });
    expect(installmentDetail(1, 5_000)).toEqual({ kind: "none" });
    expect(installmentDetail(0, 0)).toEqual({ kind: "none" });
  });

  it("mantém quantidade e valor conhecidos", () => {
    expect(installmentDetail(3, 12_000)).toEqual({
      kind: "known",
      count: 3,
      cents: 12_000,
    });
  });

  it("preserva zero real", () => {
    expect(installmentDetail(2, 0)).toEqual({
      kind: "known",
      count: 2,
      cents: 0,
    });
  });

  it("parcela desconhecida nunca vira zero nem é derivada do total", () => {
    expect(installmentDetail(3, null)).toEqual({ kind: "unknown", count: 3 });
  });
});
