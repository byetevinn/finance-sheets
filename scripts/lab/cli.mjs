#!/usr/bin/env node
import process from "node:process";
import console from "node:console";
// CLI do laboratório Google Sheets sintético (#162/#163/#164). Só arquivos locais: sem rede, sem
// credenciais, sem .env, sem servidor em porta. Carrega os módulos TypeScript de src/data/lab pelo
// próprio Vite em modo middleware (nada escuta porta; 5173/4173 nunca são usadas).
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "vite";
import { exportCommand } from "./export-command.mjs";

const USAGE = `Uso: node scripts/lab/cli.mjs <comando> [opções]
  run        [--scenario S] [--seed N] [--volume N] [--json]   geração -> reset -> importação -> comparação -> leitura -> conciliação (mock)
  expected   [--scenario S] [--seed N] [--volume N]            totais esperados do oráculo (centavos) em JSON
  export-input --out DIR --observed CAPTURA.json --expected BASELINE.json --confirm-sandbox ROTULO [--scenario S] [--seed N] [--volume N]
             TSV por aba, só colunas de entrada, para a carga manual na sandbox FICTÍCIA (captura completa + baseline independente; falha sem gerar arquivos)
  export-input --out DIR --mock [--scenario S] [--seed N] [--volume N]   TSV do MOCK local (estrutura sintética; NÃO autoriza colagem real)
  verify-input --dir DIR --observed NOVA.json --expected BASELINE.json --confirm-sandbox ROTULO   revalida a saída contra uma captura nova antes da carga
  capture-request                                              requisições spreadsheets.get (uma por aba, grade inteira) para a captura N2
  capture    RAW.json|ENVELOPE.json [...] --label L [--out FILE] [--declare-whole-sheet [--declare-trailing-empty-rows]]   sanitiza respostas salvas de spreadsheets.get (combina abas/blocos; resumo do que ficou desconhecido em stderr)
  compare    OBSERVED.json [--expected EXPECTED.json]          drift estrutural (padrão: estrutura sintética local)
  reconcile  EXPORT.json [--scenario S] [--seed N] [--volume N] concilia valores salvos de values.batchGet com o oráculo
Cenários: empty, basic, complete, limits, volume. Saídas: 0 ok; 1 divergência; 2 não verificado/inválido.`;

const VALUE_FLAGS = new Set([
  "scenario",
  "seed",
  "volume",
  "out",
  "expected",
  "label",
  "observed",
  "confirm-sandbox",
  "dir",
]);
const BOOLEAN_FLAGS = new Set([
  "json",
  "help",
  "mock",
  "declare-whole-sheet",
  "declare-trailing-empty-rows",
]);
const SCENARIO = ["scenario", "seed", "volume"];
// Parâmetro não usado pelo comando é erro (nunca ignorado em silêncio): ex.: --expected em export-input
// sem --observed, ou --out em reconcile. `positional` = nº de arquivos posicionais.
const ALLOWED = {
  run: { flags: [...SCENARIO, "json"], positional: [0, 0] },
  expected: { flags: SCENARIO, positional: [0, 0] },
  "export-input": {
    flags: [
      ...SCENARIO,
      "out",
      "mock",
      "observed",
      "expected",
      "confirm-sandbox",
    ],
    positional: [0, 0],
  },
  "verify-input": {
    flags: ["dir", "observed", "expected", "confirm-sandbox"],
    positional: [0, 0],
  },
  "capture-request": { flags: [], positional: [0, 0] },
  capture: {
    flags: [
      "label",
      "out",
      "declare-whole-sheet",
      "declare-trailing-empty-rows",
    ],
    positional: [1, Infinity],
  },
  compare: { flags: ["expected"], positional: [1, 1] },
  reconcile: { flags: SCENARIO, positional: [1, 1] },
};
function checkUsage(command, args, rest) {
  const rule = ALLOWED[command];
  if (!rule) return;
  for (const key of Object.keys(args))
    if (key !== "_" && key !== "help" && !rule.flags.includes(key))
      throw new Error(`unused_flag:--${key}`);
  if (rest.length < rule.positional[0] || rest.length > rule.positional[1])
    throw new Error("unexpected_arguments");
}
function parse(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) args._.push(a);
    else if (BOOLEAN_FLAGS.has(a.slice(2))) args[a.slice(2)] = true;
    else if (VALUE_FLAGS.has(a.slice(2))) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--"))
        throw new Error(`missing_value:${a}`);
      args[a.slice(2)] = value;
      i++;
    } else throw new Error(`unknown_flag:${a}`);
  }
  return args;
}
function safePath(path) {
  if (!path || basename(path).startsWith(".env"))
    throw new Error("path_refused");
  return resolve(path);
}
const RAW_LIMIT = 128 * 1024 * 1024; // respostas brutas de grade inteira (#81: limite explícito)
function readJson(path) {
  const file = safePath(path);
  if (statSync(file).size > RAW_LIMIT) throw new Error("raw_too_large");
  return JSON.parse(readFileSync(file, "utf8"));
}
const num = (v) => (v === undefined ? undefined : Number(v));

export async function main(argv) {
  const args = parse(argv);
  const [command, ...rest] = args._;
  if (!command || args.help) {
    console.log(USAGE);
    return command ? 0 : 2;
  }
  // Recusas baratas antes de subir o Vite: caminhos de .env nunca são lidos nem escritos.
  checkUsage(command, args, rest);
  for (const path of [
    args.out,
    args.dir,
    args.observed,
    args.expected,
    ...rest,
  ].filter(Boolean))
    if (command !== "run" && command !== "expected") safePath(path);
  const server = await createServer({
    configFile: false,
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const load = (name) => server.ssrLoadModule(`/src/data/lab/${name}.ts`);
    const options = {
      scenario: args.scenario ?? "complete",
      seed: num(args.seed),
      volume: num(args.volume),
    };
    const out = (value) => console.log(JSON.stringify(value, null, 2));
    if (command === "run") {
      const { runLocalLab } = await load("lab-pipeline");
      const report = await runLocalLab(options);
      if (args.json) out(report);
      else {
        console.log(
          `Laboratório local (${report.evidence}) — ${report.target}`,
        );
        console.log(`cenário=${report.scenario} seed=${report.seed}`);
        console.log(
          `reset: ${report.reset.steps} passos, ${report.reset.cells} células, idempotente=${report.reset.idempotent}, fórmulas destruídas=${report.reset.formulasDestroyed}`,
        );
        console.log(
          `estrutura: erros=${report.structure.errors} não verificados=${report.structure.notVerified} independente=${report.structure.independent} equivalente=${report.structure.equivalent}`,
        );
        console.log(
          `conciliação: ${report.reconciliation.length ? report.reconciliation.join("\n  ") : "sem discrepâncias"}`,
        );
        console.log(
          `NÃO comprovado por esta execução: ${report.notProven.join("; ")}`,
        );
        console.log(report.ok ? "OK" : "FALHA");
      }
      return report.ok ? 0 : 1;
    }
    if (command === "expected") {
      const { generateLab } = await load("lab-seeds");
      out(generateLab(options.scenario, options).oracle);
      return 0;
    }
    if (command === "export-input" || command === "verify-input")
      return await exportCommand({
        command,
        args,
        options,
        load,
        readJson,
        safePath,
      });
    if (command === "capture-request") {
      const { captureRequests } = await load("lab-capture-api");
      out(captureRequests());
      return 0;
    }
    if (command === "capture") {
      if (rest.length === 0 || !args.label)
        throw new Error("missing_value:capture");
      const { captureFromSheetsApi, describeCapture } =
        await load("lab-capture-api");
      const { serializeStructure } = await load("lab-capture");
      // Cobertura declarada: só para respostas sem rowMetadata/columnMetadata (ver docs); sem a flag
      // nada é presumido. As linhas finais vazias só valem com a 1ª declaração.
      if (args["declare-trailing-empty-rows"] && !args["declare-whole-sheet"])
        throw new Error("declaration_requires_whole_sheet");
      const { normalizeCaptureInputs } = await load("lab-capture-connector");
      const manifest = captureFromSheetsApi(
        normalizeCaptureInputs(
          rest.map(readJson),
          !!args["declare-whole-sheet"],
        ),
        args.label,
        args["declare-whole-sheet"]
          ? {
              wholeSheet: true,
              trailingEmptyRows: !!args["declare-trailing-empty-rows"],
            }
          : undefined,
      );
      // Resumo para o operador: o que foi comprovado e o que permanece desconhecido.
      for (const line of describeCapture(manifest)) console.error(line);
      const text = serializeStructure(manifest);
      if (args.out) writeFileSync(safePath(args.out), text);
      else process.stdout.write(text);
      return 0;
    }
    if (command === "compare") {
      const { parseStructureCapture } = await load("lab-capture");
      const { compareStructure } = await load("lab-compare");
      const { buildSyntheticStructure } = await load("lab-synthetic-structure");
      const expected = args.expected
        ? parseStructureCapture(readJson(args.expected))
        : buildSyntheticStructure();
      const report = compareStructure(
        expected,
        parseStructureCapture(readJson(rest[0])),
      );
      out(report);
      return report.drifts.some((d) => d.severity === "error")
        ? 1
        : report.equivalent
          ? 0
          : 2;
    }
    if (command === "reconcile") {
      const { generateLab } = await load("lab-seeds");
      const { tablesFromBatchGet } = await load("lab-export");
      const { reconcile } = await load("lab-reconcile");
      const { assembleSnapshot } = await server.ssrLoadModule(
        "/src/data/sheets/assemble-snapshot.ts",
      );
      const { sheetSchemas } = await server.ssrLoadModule(
        "/src/data/sheets/schema.ts",
      );
      const lab = generateLab(options.scenario, options);
      const tables = tablesFromBatchGet(readJson(rest[0]));
      const snapshot = assembleSnapshot(
        sheetSchemas.map((s) => ({
          key: s.key,
          sheet: s.name,
          ok: true,
          rows: tables[s.name],
        })),
      );
      const found = reconcile(snapshot, lab.oracle);
      console.log(
        found.length
          ? `Discrepâncias (${found.length}):\n  ${found.join("\n  ")}`
          : "Concilia: app × oráculo sem discrepâncias (centavos exatos)",
      );
      return found.length ? 1 : 0;
    }
    console.error(USAGE);
    return 2;
  } finally {
    await server.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(
        `Erro: ${error.code ?? error.message}${error.detail ? ` [${error.detail}]` : ""}`,
      );
      process.exit(2);
    },
  );
}
