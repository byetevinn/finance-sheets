import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import console from "node:console";

// Comandos export-input / verify-input (#162/F10): toda validação ocorre em memória antes de tocar o disco.
export async function exportCommand({
  command,
  args,
  options,
  load,
  readJson,
  safePath,
}) {
  const { generateLab } = await load("lab-seeds");
  const { inputBlocks, inputColumnsOf } = await load("lab-export");
  const exporter = await load("lab-export-observed");
  const { buildSyntheticStructure } = await load("lab-synthetic-structure");
  const { parseStructureCapture } = await load("lab-capture");
  const verify = command === "verify-input";
  const dir = safePath(verify ? args.dir : args.out);
  const capturePair = () => {
    // Sem captura observada e baseline revisada não há exportação para a sandbox.
    if (!args.observed) throw new Error("observed_required");
    if (!args.expected) throw new Error("baseline_required");
    return {
      observed: parseStructureCapture(readJson(args.observed)),
      baseline: parseStructureCapture(readJson(args.expected)),
      confirmedLabel: args["confirm-sandbox"],
    };
  };
  const mockOnly = () => {
    for (const key of ["observed", "expected", "confirm-sandbox"])
      if (args[key] !== undefined) throw new Error(`unused_flag:--${key}`);
  };
  if (verify) {
    const index = JSON.parse(readFileSync(join(dir, "indice.json"), "utf8"));
    const pair = capturePair();
    const lab = generateLab(index.scenario, {
      seed: index.seed,
      volume: index.volume ?? undefined,
    });
    const files = Object.fromEntries(
      readdirSync(dir)
        .filter((f) => f.endsWith(".tsv"))
        .map((f) => [f, readFileSync(join(dir, f), "utf8")]),
    );
    const problem = await exporter.verifyExport(index, files, {
      ...pair,
      tables: lab.tables,
    });
    if (problem) throw Object.assign(new Error(problem), { code: problem });
    console.log(
      `Saída em ${dir} confere com a estrutura revalidada: pode iniciar a carga manual.`,
    );
    return 0;
  }
  if (args.mock && args.observed === undefined) mockOnly();
  else if (args.mock) throw new Error("mock_with_capture");
  const lab = generateLab(options.scenario, options);
  let blocks;
  let meta;
  let columns;
  if (args.mock) {
    const structure = buildSyntheticStructure();
    blocks = inputBlocks(structure, lab.tables);
    columns = inputColumnsOf(structure);
    meta = {
      evidence: "mock",
      structureDigest: null,
      baselineDigest: null,
      coverage: null,
      label: null,
    };
  } else {
    const pair = capturePair();
    blocks = exporter.sandboxInputBlocks({ ...pair, tables: lab.tables });
    const { buildStructureManifest } = await load("lab-manifest");
    columns = inputColumnsOf(buildStructureManifest());
    meta = {
      evidence: "sandbox-n2",
      structureDigest: await exporter.structureDigest(pair.observed),
      baselineDigest: await exporter.structureDigest(pair.baseline),
      label: pair.confirmedLabel,
      coverage: exporter.coverageOf(pair.observed),
    };
  }
  const { index, files } = await exporter.buildExport(blocks, {
    ...meta,
    scenario: options.scenario,
    seed: lab.seed,
    volume: options.volume ?? null,
  });
  // Tudo validado e montado em memória: só agora toca o disco, e só em pasta nova/vazia
  // (saída antiga nunca se mistura com a nova).
  if (existsSync(dir) && readdirSync(dir).length)
    throw new Error("out_not_empty");
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(dir, name), text);
  writeFileSync(
    join(dir, "indice.json"),
    JSON.stringify(index, null, 2) + "\n",
  );
  writeFileSync(
    join(dir, "colunas-de-entrada.json"),
    JSON.stringify(columns, null, 2) + "\n",
  );
  console.log(
    `${index.blocks.length} blocos (${index.evidence}) em ${dir}: cole cada .tsv na célula indicada em indice.json (só colunas de entrada; nunca nas automáticas)` +
      (args.mock ? " — MOCK: não use para colar na planilha real" : ""),
  );
  return 0;
}
