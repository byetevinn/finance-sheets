import { describe, expect, it } from "vitest";
import { describeCapture } from "../lab/lab-capture-api";
import { serializeStructure } from "../lab/lab-capture";
import { compareStructure } from "../lab/lab-compare";
import type { StructureManifest } from "../lab/lab-manifest";
import {
  capture,
  driftsOf,
  FULL,
  greater,
  list,
  pessoas,
  rowsWith,
  SECRET,
  sheet,
  sheetOf,
} from "./lab-capture-support";

describe("captura integral delimitada (#162/F8)", () => {
  it("lê regras linha a linha em intervalos exatos e descarta valores e título", () => {
    const manifest = pessoas();
    const text = serializeStructure(manifest);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("Real");
    const s = sheetOf(manifest, "Pessoas");
    expect(s.headers).toEqual(["ID pessoa", "Nome", "Saldo (auto)", "Valor"]);
    expect(s.grid).toEqual({ rows: FULL, columns: 4 });
    expect(s.formulas).toEqual([
      { column: "C", formula: "=SOMA(A:A)", range: "2:2" },
    ]);
    expect(s.validations).toEqual([
      {
        column: "B",
        condition: "ONE_OF_LIST",
        values: ["A", "B"],
        strict: false,
        showCustomUi: false,
        range: `2:${FULL}`,
      },
    ]);
    expect(s.formats).toEqual([
      { column: "D", type: "NUMBER", pattern: "#,##0.00", range: `2:${FULL}` },
    ]);
    expect(manifest).toMatchObject({
      locale: "pt_BR",
      timeZone: "America/Sao_Paulo",
    });
  });
  it("operandos numéricos diferentes (inclusive só na última linha) divergem", () => {
    const one = pessoas((r) => ({
      dataValidation: greater(r === FULL - 1 ? "101" : "1"),
    }));
    const two = pessoas((r) => ({
      dataValidation: greater(r === FULL - 1 ? "102" : "2"),
    }));
    const diff = (a: StructureManifest, b: StructureManifest) =>
      driftsOf(
        a,
        { ...b, provenance: { kind: "capture", label: "outra" } },
        "validations",
      );
    expect(sheetOf(one, "Pessoas").validations).toHaveLength(2);
    expect(diff(one, two).length).toBeGreaterThan(0);
    const lastOnly = pessoas((r) => ({
      dataValidation: greater(r === FULL - 1 ? "102" : "1"),
    }));
    expect(diff(one, lastOnly).length).toBeGreaterThan(0);
    expect(diff(one, one)).toEqual([]);
  });
  it("preserva condição, referência/fórmula, data relativa e opções", () => {
    const m = pessoas(() => ({
      dataValidation: {
        condition: {
          type: "CUSTOM_FORMULA",
          values: [{ userEnteredValue: "=A2>0" }],
        },
        strict: true,
        showCustomUi: true,
      },
    }));
    expect(sheetOf(m, "Pessoas").validations![0]).toMatchObject({
      condition: "CUSTOM_FORMULA",
      values: ["=A2>0"],
      strict: true,
      showCustomUi: true,
    });
    const date = pessoas(() => ({
      dataValidation: {
        condition: { type: "DATE_BEFORE", values: [{ relativeDate: "TODAY" }] },
      },
    }));
    expect(sheetOf(date, "Pessoas").validations![0].values).toEqual([
      "relative:TODAY",
    ]);
    const loose = pessoas(() => ({ dataValidation: greater("1", false) }));
    const strict = pessoas(() => ({ dataValidation: greater("1", true) }));
    const other = {
      ...strict,
      provenance: { kind: "capture", label: "x" },
    } as StructureManifest;
    expect(driftsOf(loose, other, "validations").map((d) => d.code)).toEqual([
      "rule_changed",
    ]);
  });
  it("regra só intermediária e lacuna geram intervalos próprios, não 2:última", () => {
    const middle = pessoas((r) =>
      r === 3 || r === 4 ? { dataValidation: list("A") } : null,
    );
    expect(sheetOf(middle, "Pessoas").validations!.map((v) => v.range)).toEqual(
      ["4:5"],
    );
    const gap = pessoas((r) =>
      r === 4 ? null : { dataValidation: list("A") },
    );
    expect(sheetOf(gap, "Pessoas").validations!.map((v) => v.range)).toEqual([
      "2:4",
      "6:7",
    ]);
    const whole = pessoas(() => ({ dataValidation: list("A") }));
    const other = {
      ...gap,
      provenance: { kind: "capture", label: "x" },
    } as StructureManifest;
    const codes = driftsOf(whole, other, "validations").map((d) => d.code);
    expect(codes).toContain("rule_missing");
    expect(codes).toContain("rule_extra");
  });
  it("rótulo igual não é independente; rótulo diferente só satisfaz a checagem formal (confiança do operador)", () => {
    const a = pessoas();
    expect(compareStructure(a, pessoas()).independent).toBe(false);
    expect(compareStructure(a, a).independent).toBe(false);
    const other = capture(
      sheet(
        "Pessoas",
        [FULL, 4],
        rowsWith(() => ({ dataValidation: list("A", "B") })),
      ),
      "outra-coleta",
    );
    // O rótulo é declarado pelo operador: a ferramenta não consegue provar a origem da coleta.
    expect(compareStructure(a, other).independent).toBe(true);
  });
});

describe("observação insuficiente permanece desconhecida (#162/F8)", () => {
  const rows = rowsWith(() => ({ dataValidation: list("A", "B") }));
  it("amostragem de linhas 1, 2 e última não prova o intervalo: regras desconhecidas", () => {
    const sampled = capture(
      sheet("Pessoas", [FULL, 4], rows, [
        { r0: 0, c0: 0, rows: 2, cols: 4 },
        { r0: FULL - 1, c0: 0, rows: 1, cols: 4 },
      ]),
    );
    const s = sheetOf(sampled, "Pessoas");
    expect(s.headers).not.toBeNull();
    expect([s.formulas, s.validations, s.formats]).toEqual([null, null, null]);
    expect(describeCapture(sampled)[0]).toContain("PARCIAL");
    const report = compareStructure(pessoas(), {
      ...sampled,
      provenance: { kind: "capture", label: "x" },
    });
    expect(report.notVerified.map((n) => n.aspect)).toEqual(
      expect.arrayContaining(["formulas", "validations", "formats"]),
    );
    expect(report.equivalent).toBe(false);
    expect(report.resetReady).toBe(false);
  });
  it("bloco sem metadados de extensão não prova nada (formato antigo)", () => {
    const old = sheet("Pessoas", [FULL, 4], rows);
    delete (old.sheets[0].data[0] as Record<string, unknown>).rowMetadata;
    const s = sheetOf(capture(old), "Pessoas");
    expect(s.headers).toBeNull();
    expect([s.formulas, s.validations, s.formats]).toEqual([null, null, null]);
  });
  it("colunas fora do bloco (captura só A:C) deixam a grade não comprovada", () => {
    const s = sheetOf(
      capture(
        sheet("Pessoas", [FULL, 4], rows, [
          { r0: 0, c0: 0, rows: FULL, cols: 3 },
        ]),
      ),
      "Pessoas",
    );
    expect(s.formulas).toBeNull();
  });
  it("aba sem bloco de dados (bloco ausente) tem tudo desconhecido, não vazio", () => {
    const empty = {
      sheets: [
        {
          properties: {
            title: "Pessoas",
            sheetType: "GRID",
            gridProperties: { rowCount: 5, columnCount: 3 },
          },
        },
      ],
    };
    const s = sheetOf(capture(empty), "Pessoas");
    expect([
      s.headers,
      s.formulas,
      s.validations,
      s.formats,
      s.auxiliary,
    ]).toEqual([null, null, null, null, null]);
    expect(s.grid).toEqual({ rows: 5, columns: 3 });
  });
  it("validação sem operando representável torna só as validações desconhecidas", () => {
    const m = pessoas(() => ({
      dataValidation: { condition: { type: "NUMBER_GREATER", values: [{}] } },
    }));
    const s = sheetOf(m, "Pessoas");
    expect(s.validations).toBeNull();
    expect(s.formulas).not.toBeNull();
  });
  it("opção ausente no observado é não verificada, nunca equivalente a false", () => {
    const expected = pessoas(() => ({ dataValidation: greater("1") }));
    const copy = structuredClone(
      pessoas(() => ({ dataValidation: greater("1") })),
    ) as unknown as {
      sheets: { name: string; validations: { strict?: boolean }[] }[];
    };
    for (const rule of copy.sheets.find((x) => x.name === "Pessoas")!
      .validations)
      delete rule.strict;
    const report = compareStructure(expected, {
      ...(copy as unknown as StructureManifest),
      provenance: { kind: "capture", label: "x" },
    });
    expect(report.notVerified.some((n) => n.aspect === "validations")).toBe(
      true,
    );
  });
});
