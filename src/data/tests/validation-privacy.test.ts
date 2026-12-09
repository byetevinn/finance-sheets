import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../shared/session/demo-snapshot";
import { validateRawGroups, validateSnapshot } from "../sheets/validation";

describe("sanitização de erros de validação", () => {
  it("omite identificadores duplicados e de referências inválidas", () => {
    const duplicate = structuredClone(demoSnapshot);
    duplicate.people = [
      { ...duplicate.people[0], id: "identificador-ficticio" },
      { ...duplicate.people[0], id: "identificador-ficticio" },
    ];
    expect(() => validateSnapshot(duplicate)).toThrow("Duplicate ID");
    try {
      validateSnapshot(duplicate);
    } catch (error) {
      expect(String(error)).not.toContain("identificador-ficticio");
    }
    const invalid = structuredClone(demoSnapshot);
    invalid.debts[0].id = "identificador-ficticio";
    invalid.debts[0].personId = "ausente-ficticio";
    try {
      validateSnapshot(invalid);
      expect.fail("referência inválida não detectada");
    } catch (error) {
      expect(String(error)).toContain("Invalid reference");
      expect(String(error)).not.toContain("identificador-ficticio");
      expect(String(error)).not.toContain("ausente-ficticio");
    }
  });

  it("omite o identificador de linha em referências de grupo", () => {
    const row = Array(17).fill("");
    row[0] = "identificador-ficticio";
    row[16] = "grupo-ausente";
    expect(() =>
      validateRawGroups({ installments: [row] }, demoSnapshot),
    ).toThrow("Invalid reference: installments group");
  });
});
