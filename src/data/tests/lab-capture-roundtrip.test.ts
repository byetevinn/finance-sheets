import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../lab/lab-capture-api";
import { compareStructure } from "../lab/lab-compare";
import { type StructureManifest } from "../lab/lab-manifest";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";
import { responses, shrink } from "./lab-capture-responses";

describe("resposta → captura → comparação, estrutura completa (#162/F8)", () => {
  const expected = shrink(buildSyntheticStructure());
  it("captura integral por aba é equivalente e pronta para reset; nada é inferido", () => {
    const observed = captureFromSheetsApi(
      responses(expected),
      "sandbox-ficticia-1",
    );
    const report = compareStructure(expected, observed);
    expect(report.drifts).toEqual([]);
    expect(report.notVerified).toEqual([]);
    expect(report).toMatchObject({
      independent: true,
      equivalent: true,
      resetReady: true,
    });
  });
  it("captura só da amostra (linhas iniciais) é rejeitada para reset e não declara equivalência", () => {
    const observed = captureFromSheetsApi(
      responses(expected, () => false),
      "sandbox-ficticia-1",
    );
    const report = compareStructure(expected, observed);
    expect(report.resetReady).toBe(false);
    expect(report.equivalent).toBe(false);
    expect(report.notVerified.some((n) => n.operational)).toBe(true);
  });
  it("alteração de operando numa linha intermediária é detectada na captura integral", () => {
    const changed = structuredClone(expected) as unknown as {
      sheets: {
        name: string;
        validations: { range: string; values: string[] }[];
      }[];
    };
    const target = changed.sheets.find((s) => s.validations?.length)!;
    const rule = target.validations[0];
    // Divide a regra: 2..99 com valores normais; 100 com operando alterado; 101.. normal.
    target.validations.splice(
      0,
      1,
      { ...rule, range: "2:99" },
      { ...rule, range: "100:100", values: [...rule.values, "EXTRA"] },
      { ...rule, range: "101:300" },
    );
    const observed = captureFromSheetsApi(
      responses(changed as unknown as StructureManifest),
      "sandbox-ficticia-1",
    );
    const drifts = compareStructure(expected, observed).drifts;
    expect(
      drifts.some(
        (d) => d.aspect === "validations" && d.code !== "rule_duplicate",
      ),
    ).toBe(true);
  });
});
