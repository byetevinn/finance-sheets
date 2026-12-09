/* global process, console */
import { listRepoFiles, readText, report } from "./lib/files.mjs";
import { checkNaming } from "./naming-rules.mjs";
import { checkLimits } from "./limits-rules.mjs";
import { buildGraph, loadCompilerOptions } from "./import-graph.mjs";
import { checkImports } from "./import-rules.mjs";

const root = process.cwd();
const targets = process.argv.slice(2);
const wanted = targets.length ? targets : ["naming", "limits", "imports"];
const paths = listRepoFiles(root);
const read = (p) => readText(root, p);
let failed = false;
const show = (title, violations) => {
  if (violations.length) failed = true;
  console.log(report(title, violations));
};

if (wanted.includes("naming"))
  show("nomenclatura e caminhos", checkNaming(paths, read));
if (wanted.includes("limits"))
  show("limites de linhas (300 impl./400 testes)", checkLimits(paths, read));
if (wanted.includes("imports")) {
  const graph = buildGraph(root, paths, read, loadCompilerOptions(root));
  const { violations, typeCycles } = checkImports(graph);
  show("fronteiras, imports e ciclos de runtime", violations);
  for (const c of typeCycles)
    console.log(
      `  ℹ ciclo somente de tipos (não bloqueia): ${c.join(" <-> ")}`,
    );
}
process.exit(failed ? 1 : 0);
