import process from "node:process";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../../../src/data/lab/lab-capture-api.ts";
import { CAPTURE_FIELDS } from "../../../src/data/lab/lab-capture-api.ts";
import { serializeStructure } from "../../../src/data/lab/lab-capture.ts";
import { buildSyntheticStructure } from "../../../src/data/lab/lab-synthetic-structure.ts";
import {
  responses,
  shrink,
} from "../../../src/data/tests/lab-capture-responses.ts";

const exec = promisify(execFile);
const run = (...args) =>
  exec(process.execPath, ["scripts/lab/cli.mjs", ...args], {
    timeout: 60000,
  }).then(
    (r) => ({ status: 0, stdout: r.stdout, stderr: r.stderr }),
    (e) => ({ status: e.code, stdout: e.stdout ?? "", stderr: e.stderr ?? "" }),
  );

const dir = mkdtempSync(join(tmpdir(), "lab-export-"));
const base = shrink(buildSyntheticStructure());
function save(name, label, withFormula = false) {
  const copy = JSON.parse(JSON.stringify(base));
  if (withFormula) {
    const sheet = copy.sheets.find((s) => s.name === "Dívidas");
    sheet.formulas.push({
      column: "A",
      formula: "=SINTETICO(A)",
      range: "2:2",
    });
  }
  const file = join(dir, name);
  writeFileSync(
    file,
    serializeStructure(captureFromSheetsApi(responses(copy), label)),
  );
  return file;
}
const baseline = save("baseline.json", "sandbox-ficticia-1");
const observed = save("observed.json", "sandbox-ficticia-2");
const conflicting = save("conflict.json", "sandbox-ficticia-2", true);
const good = [
  "--observed",
  observed,
  "--expected",
  baseline,
  "--confirm-sandbox",
  "sandbox-ficticia-2",
  "--scenario",
  "basic",
];

describe("CLI export-input / verify-input (#162/F10): fluxo efetivo", () => {
  it("conflito de fórmula em Dívidas!A2 bloqueia sem gerar arquivo; flags ignoradas e saída ambígua são recusadas", async () => {
    const out = join(dir, "blocked");
    const [conflict, asExpected, noObserved, mockCapture, unused, nonEmpty] =
      await Promise.all([
        run(
          "export-input",
          "--out",
          out,
          "--observed",
          conflicting,
          "--expected",
          baseline,
          "--confirm-sandbox",
          "sandbox-ficticia-2",
          "--scenario",
          "basic",
        ),
        // Reprodução do achado: a captura só em --expected nunca autoriza nada.
        run(
          "export-input",
          "--out",
          out,
          "--expected",
          conflicting,
          "--scenario",
          "basic",
        ),
        run("export-input", "--out", out),
        run("export-input", "--out", out, "--mock", "--observed", observed),
        run("reconcile", observed, "--out", out),
        run("export-input", "--out", dir, ...good),
      ]);
    expect(conflict.status).toBe(2);
    expect(conflict.stderr).toContain("input_column_conflict");
    expect(asExpected.status).toBe(2);
    expect(asExpected.stderr).toContain("observed_required");
    expect([noObserved.status, mockCapture.status, unused.status]).toEqual([
      2, 2, 2,
    ]);
    expect(unused.stderr).toContain("unused_flag");
    expect(nonEmpty.stderr).toContain("out_not_empty");
    expect(existsSync(out)).toBe(false);
  });
  it("captura completa gera TSV + índice vinculado ao cenário/estrutura e a revalidação detecta mudanças; mock preservado e rotulado", async () => {
    const out = join(dir, "ok");
    const ok = await run("export-input", "--out", out, ...good);
    expect(ok.status).toBe(0);
    const index = JSON.parse(readFileSync(join(out, "indice.json"), "utf8"));
    expect(index).toMatchObject({
      evidence: "sandbox-n2",
      scenario: "basic",
      label: "sandbox-ficticia-2",
    });
    expect(index.structureDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(readdirSync(out).filter((f) => f.endsWith(".tsv"))).toHaveLength(
      index.blocks.length,
    );
    const fresh = save("fresh.json", "sandbox-ficticia-3");
    const verifyArgs = (obs, label) => [
      "verify-input",
      "--dir",
      out,
      "--observed",
      obs,
      "--expected",
      baseline,
      "--confirm-sandbox",
      label,
    ];
    expect((await run(...verifyArgs(fresh, "sandbox-ficticia-3"))).status).toBe(
      0,
    );
    writeFileSync(join(out, index.blocks[0].file), "adulterado\n");
    const tampered = await run(...verifyArgs(fresh, "sandbox-ficticia-3"));
    expect(tampered.status).toBe(2);
    expect(tampered.stderr).toContain("file_mismatch");
    const mock = join(dir, "mock");
    expect(
      (
        await run(
          "export-input",
          "--out",
          mock,
          "--mock",
          "--scenario",
          "basic",
        )
      ).status,
    ).toBe(0);
    expect(
      JSON.parse(readFileSync(join(mock, "indice.json"), "utf8")).evidence,
    ).toBe("mock");
  });
  it("capture: cobertura declarada exige a flag, fica registrada e é anunciada; a 2ª declaração sozinha é recusada", async () => {
    const raw = join(dir, "raw-bare.json");
    writeFileSync(
      raw,
      JSON.stringify({
        properties: { locale: "pt_BR", timeZone: "America/Sao_Paulo" },
        sheets: [
          {
            properties: {
              title: "Pessoas",
              sheetType: "GRID",
              gridProperties: { rowCount: 50, columnCount: 10 },
            },
            data: [
              {
                startRow: 0,
                startColumn: 0,
                rowData: [
                  {
                    values: [
                      { userEnteredValue: { stringValue: "ID pessoa" } },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    const plain = join(dir, "c-plain.json");
    const declared = join(dir, "c-declared.json");
    const [a, b, c] = await Promise.all([
      run("capture", raw, "--label", "x-1", "--out", plain),
      run(
        "capture",
        raw,
        "--label",
        "x-1",
        "--out",
        declared,
        "--declare-whole-sheet",
        "--declare-trailing-empty-rows",
      ),
      run("capture", raw, "--label", "x-1", "--declare-trailing-empty-rows"),
    ]);
    expect([a.status, b.status, c.status]).toEqual([0, 0, 2]);
    expect(
      JSON.parse(readFileSync(plain, "utf8")).provenance.coverage,
    ).toBeUndefined();
    expect(JSON.parse(readFileSync(declared, "utf8")).provenance.coverage).toBe(
      "declared",
    );
    expect(b.stderr).toContain("DECLARADA");
    expect(a.stderr).not.toContain("DECLARADA");
  });
  it("capture: envelope do conector (sem offsets) exige a declaração e registra cobertura declarada; aba vazia só com as duas", async () => {
    const file = join(dir, "envelope.json");
    writeFileSync(
      file,
      JSON.stringify({
        envelope: "connector-v1",
        sheet: "Dashboard",
        range: "A1:C3",
        fields: CAPTURE_FIELDS,
        grid: { rows: 3, columns: 3 },
        locale: "pt_BR",
        timeZone: "America/Sao_Paulo",
        data: [{}],
      }),
    );
    const out = join(dir, "env-capture.json");
    const [none, whole, both] = await Promise.all([
      run("capture", file, "--label", "x-1"),
      run("capture", file, "--label", "x-1", "--declare-whole-sheet"),
      run(
        "capture",
        file,
        "--label",
        "x-1",
        "--out",
        out,
        "--declare-whole-sheet",
        "--declare-trailing-empty-rows",
      ),
    ]);
    expect(none.status).toBe(2);
    expect(none.stderr).toContain("declaration_required");
    expect(whole.stderr).toContain("PARCIAL");
    expect(both.status).toBe(0);
    const sheet = JSON.parse(readFileSync(out, "utf8"));
    expect(sheet.provenance.coverage).toBe("declared");
    expect(sheet.sheets[0].formulas).toEqual([]);
  });
});
