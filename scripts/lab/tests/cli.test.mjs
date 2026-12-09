import process from "node:process";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const exec = promisify(execFile);
const run = (...args) =>
  exec(process.execPath, ["scripts/lab/cli.mjs", ...args], {
    timeout: 60000,
  }).then(
    (r) => ({ status: 0, stdout: r.stdout }),
    (e) => ({ status: e.code, stdout: e.stdout ?? "" }),
  );

describe("CLI do laboratório (#162/#163/#164): só arquivos, sem rede", () => {
  it("run --json, capture e compare funcionam pelos pontos de entrada; .env é recusado", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lab-cli-"));
    const raw = join(dir, "raw.json");
    writeFileSync(
      raw,
      JSON.stringify({
        properties: { locale: "pt_BR", timeZone: "America/Sao_Paulo" },
        sheets: [
          {
            properties: {
              title: "Pessoas",
              sheetType: "GRID",
              gridProperties: { rowCount: 5000, columnCount: 10 },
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
    const out = join(dir, "capture.json");
    // Processos independentes em paralelo: cada um sobe seu próprio Vite em modo middleware.
    const [full, capture, env, unknown, missing, requests, noLabel] =
      await Promise.all([
        run("run", "--scenario", "basic", "--seed", "2", "--json"),
        run("capture", raw, "--label", "sandbox-ficticia-1", "--out", out),
        run("capture", join(dir, ".env"), "--label", "x"),
        run("run", "--inexistente"),
        run("run", "--seed", "--json"),
        run("capture-request"),
        run("capture", raw),
      ]);
    expect([unknown.status, missing.status, noLabel.status]).toEqual([2, 2, 2]);
    const listed = JSON.parse(requests.stdout);
    expect(listed).toHaveLength(17);
    expect(listed[0].path).toContain("{SPREADSHEET_ID}");
    expect(full.status).toBe(0);
    const report = JSON.parse(full.stdout);
    expect(report).toMatchObject({
      evidence: "synthetic-local",
      ok: true,
      reconciliation: [],
    });
    expect(report.notProven.join()).toMatch(/Google/);
    expect(capture.status).toBe(0);
    expect(JSON.parse(readFileSync(out, "utf8")).provenance.kind).toBe(
      "capture",
    );
    expect(env.status).toBe(2);
    // Captura parcial: há drift (abas/cabeçalhos ausentes), nunca equivalente.
    expect((await run("compare", out)).status).toBe(1);
  });
});
