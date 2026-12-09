import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import {
  buildGraph,
  extractDependencies,
  loadCompilerOptions,
} from "../import-graph.mjs";
import { checkImports, layerOf } from "../import-rules.mjs";

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Projeto sintético em diretório temporário, com a mesma resolução TS (Bundler) do projeto. */
function project(files) {
  const root = mkdtempSync(join(tmpdir(), "fs-imports-"));
  dirs.push(root);
  const all = {
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        strict: true,
        baseUrl: ".",
        paths: { "@d/*": ["src/domain/*"] },
      },
      include: ["src"],
    }),
    ...files,
  };
  for (const [p, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), text);
  }
  const paths = Object.keys(files);
  const graph = buildGraph(
    root,
    paths,
    (p) => files[p],
    loadCompilerOptions(root),
  );
  return { graph, result: checkImports(graph) };
}

test("extrai todas as formas de dependência e distingue tipo de runtime", () => {
  const deps = extractDependencies(
    "src/x.ts",
    [
      'import a from "./a";',
      'import type { B } from "./b";',
      'import { type C, type D } from "./c";',
      'import { type E, e } from "./e";',
      'import "./side";',
      'export { f } from "./f";',
      'export type { G } from "./g";',
      'export * from "./h";',
      'const m = import("./dyn");',
      'type T = import("./t").T;',
      'const r = require("./req");',
    ].join("\n"),
  );
  const kinds = Object.fromEntries(
    deps.map((d) => [d.spec, `${d.kind}:${d.form}`]),
  );
  assert.deepEqual(kinds, {
    "./a": "runtime:import",
    "./b": "type:import",
    "./c": "type:import",
    "./e": "runtime:import",
    "./side": "runtime:side-effect",
    "./f": "runtime:reexport",
    "./g": "type:reexport",
    "./h": "runtime:reexport",
    "./dyn": "runtime:dynamic",
    "./t": "type:import-type",
    "./req": "runtime:require",
  });
});

test("ciclo de runtime direto e via reexport falha; ciclo só de tipos é informativo", () => {
  const runtime = project({
    "src/shared/lib/model.ts":
      'export { cut } from "./cut";\nexport const build = 1;\n',
    "src/shared/lib/cut.ts":
      'import { build } from "./model";\nexport const cut = build;\n',
  });
  assert.match(
    runtime.result.violations.join("\n"),
    /ciclo de runtime: src\/shared\/lib\/cut\.ts <-> src\/shared\/lib\/model\.ts/,
  );

  const types = project({
    "src/shared/lib/a.ts":
      'import type { B } from "./b";\nexport type A = { b?: B };\n',
    "src/shared/lib/b.ts":
      'import { type A } from "./a";\nexport type B = { a?: A };\n',
  });
  assert.deepEqual(types.result.violations, []);
  assert.equal(types.result.typeCycles.length, 1);
});

test("direção das camadas: domain/shared não sobem; app compõe; features só via shared/domain", () => {
  const bad = project({
    "src/domain/money.ts":
      'import { x } from "../shared/lib/x";\nexport const m = x;\n',
    "src/shared/lib/x.ts":
      'import { App } from "../../app/app";\nexport const x = App;\n',
    "src/app/app.ts": "export const App = 1;\n",
    "src/features/agenda/a.ts":
      'import { App } from "../../app/app";\nexport const a = App;\n',
  });
  const text = bad.result.violations.join("\n");
  assert.match(
    text,
    /src\/domain\/money\.ts -> src\/shared\/lib\/x\.ts .*camada domain não pode depender de shared/,
  );
  assert.match(
    text,
    /src\/shared\/lib\/x\.ts -> src\/app\/app\.ts .*camada shared não pode depender de app/,
  );
  assert.match(
    text,
    /src\/features\/agenda\/a\.ts -> src\/app\/app\.ts .*camada features/,
  );

  const good = project({
    "src/domain/money.ts": "export const m = 1;\n",
    "src/shared/lib/x.ts":
      'import { m } from "../../domain/money";\nexport const x = m;\n',
    "src/features/agenda/a.ts":
      'import { x } from "../../shared/lib/x";\nexport const a = x;\n',
    "src/app/app.ts":
      'import { a } from "../features/agenda/a";\nexport const App = a;\n',
  });
  assert.deepEqual(good.result.violations, []);
});

test("resolve aliases de paths do tsconfig e reconhece a camada real", () => {
  const p = project({
    "src/domain/money.ts": "export const m = 1;\n",
    "src/shared/lib/x.ts":
      'import { m } from "@d/money";\nexport const x = m;\n',
  });
  assert.ok(
    p.graph.edges.some(
      (e) => e.from === "src/shared/lib/x.ts" && e.to === "src/domain/money.ts",
    ),
  );
  assert.equal(layerOf("src/features/agenda/a.ts"), "features/agenda");
});

test("fronteira entre features: só entradas públicas; composição declarada passa", () => {
  const files = {
    "src/features/agenda/lib/agenda-cut.ts": "export const cut = 1;\n",
    "src/features/agenda/lib/internal.ts": "export const hidden = 1;\n",
    "src/features/dashboard/ok.ts":
      'import { cut } from "../agenda/lib/agenda-cut";\nexport const ok = cut;\n',
    "src/features/dashboard/bad.ts":
      'import type { hidden } from "../agenda/lib/internal";\nexport type Bad = typeof hidden;\n',
  };
  const root = project(files).graph;
  const r = checkImports(root, {
    publicEntries: { agenda: ["lib/agenda-cut.ts"] },
  });
  assert.equal(r.violations.length, 1);
  assert.match(
    r.violations[0],
    /dashboard\/bad\.ts -> .*internal\.ts \(type\): feature dashboard importa interno de agenda; use uma entrada pública \(lib\/agenda-cut\.ts\)/,
  );
});

test("ciclo de runtime entre features e import quebrado são reportados", () => {
  const entries = { a: ["a.ts"], b: ["b.ts"] };
  const files = {
    "src/features/a/a.ts": 'import { b } from "../b/b";\nexport const a = b;\n',
    "src/features/b/b.ts": 'import { a } from "../a/a";\nexport const b = a;\n',
    "src/features/b/broken.ts": 'import "./nao-existe";\n',
  };
  const r = checkImports(project(files).graph, { publicEntries: entries });
  const text = r.violations.join("\n");
  assert.match(
    text,
    /ciclo de runtime entre features: features\/a <-> features\/b/,
  );
  assert.match(text, /não resolve para um arquivo/);
});

test("produção não importa testes nem arquivos fora de src; testes podem compor livremente", () => {
  const r = project({
    "src/shared/lib/helper.ts": "export const h = 1;\n",
    "src/shared/lib/tests/fixture.ts": "export const f = 1;\n",
    "src/shared/lib/uses-test.ts":
      'import { f } from "./tests/fixture";\nexport const u = f;\n',
    "src/shared/lib/tests/t.test.ts":
      'import { h } from "../helper";\nimport { f } from "./fixture";\nexport const t = h + f;\n',
  }).result;
  assert.equal(r.violations.length, 1);
  assert.match(
    r.violations[0],
    /uses-test\.ts -> .*fixture\.ts .*não pode importar testes/,
  );
});
