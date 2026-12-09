import {
  COMPUTED_IMPORT_ALLOWLIST,
  EXTERNAL_IMPORT_ALLOWLIST,
  LAYER_RULES,
  PUBLIC_ENTRIES,
  UNLAYERED_ALLOWED,
} from "./structure-config.mjs";
import { isTestPath } from "./lib/files.mjs";

/**
 * "src/features/agenda/x.ts" -> "features/agenda"; "src/shared/y.ts" -> "shared"; fora de src -> null.
 * Arquivo na raiz de src/ (sem pasta de camada) devolve "(raiz)".
 */
export function layerOf(path) {
  if (!path.startsWith("src/")) return null;
  const m = path.match(/^src\/(features\/[^/]+|[^/]+)\//);
  return m ? m[1] : "(raiz)";
}
const baseLayer = (l) => (l.startsWith("features/") ? "features" : l);

/** Componentes fortemente conexos (Tarjan, iterativo) com mais de um nó ou auto-laço. */
export function findCycles(edges) {
  const adj = new Map();
  for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, new Set());
    adj.get(e.from).add(e.to);
    if (!adj.has(e.to)) adj.set(e.to, new Set());
  }
  let index = 0;
  const idx = new Map(),
    low = new Map(),
    onStack = new Set(),
    stack = [],
    out = [];
  for (const root of adj.keys()) {
    if (idx.has(root)) continue;
    const work = [[root, [...adj.get(root)], 0]];
    idx.set(root, index);
    low.set(root, index++);
    stack.push(root);
    onStack.add(root);
    while (work.length) {
      const frame = work[work.length - 1];
      const [v, nbrs] = frame;
      if (frame[2] < nbrs.length) {
        const w = nbrs[frame[2]++];
        if (!idx.has(w)) {
          idx.set(w, index);
          low.set(w, index++);
          stack.push(w);
          onStack.add(w);
          work.push([w, [...adj.get(w)], 0]);
        } else if (onStack.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
      } else {
        work.pop();
        if (work.length) {
          const p = work[work.length - 1][0];
          low.set(p, Math.min(low.get(p), low.get(v)));
        }
        if (low.get(v) === idx.get(v)) {
          const comp = [];
          let w;
          do {
            w = stack.pop();
            onStack.delete(w);
            comp.push(w);
          } while (w !== v);
          if (comp.length > 1 || adj.get(v).has(v)) out.push(comp.sort());
        }
      }
    }
  }
  return out;
}

const isProd = (p) => p.startsWith("src/") && !isTestPath(p);

/**
 * @param {{edges:any[], unresolved:any[]}} graph
 * @param {{layerRules?:object, publicEntries?:object}} [cfg]
 * @returns {{violations:string[], typeCycles:string[][]}}
 */
export function checkImports(graph, cfg = {}) {
  const layerRules = cfg.layerRules ?? LAYER_RULES;
  const publicEntries = cfg.publicEntries ?? PUBLIC_ENTRIES;
  const violations = [];
  for (const u of graph.unresolved)
    violations.push(
      `${u.from}: import "${u.spec}" não resolve para um arquivo`,
    );

  const known = (l) => Object.hasOwn(layerRules, baseLayer(l));
  for (const f of graph.files ?? [])
    if (isProd(f) && !known(layerOf(f)) && !UNLAYERED_ALLOWED[f])
      violations.push(
        `${f}: módulo fora das camadas conhecidas (${Object.keys(layerRules).join(", ")}); mova-o para a camada correta`,
      );
  for (const c of graph.computed ?? [])
    if (isProd(c.from) && !COMPUTED_IMPORT_ALLOWLIST[c.from])
      violations.push(
        `${c.from}: ${c.form === "glob" ? "import.meta.glob" : "import dinâmico/require"} não estático não é analisável; use literal estático ou declare exceção exata em COMPUTED_IMPORT_ALLOWLIST`,
      );

  for (const e of graph.edges.filter((x) => isProd(x.from))) {
    if (isTestPath(e.to) || e.to.startsWith("scripts/")) {
      violations.push(
        `${e.from} -> ${e.to} (${e.kind}): código de produção não pode importar testes, fixtures ou scripts`,
      );
      continue;
    }
    if (!e.to.startsWith("src/")) {
      if (!EXTERNAL_IMPORT_ALLOWLIST[`${e.from} -> ${e.to}`])
        violations.push(
          `${e.from} -> ${e.to} (${e.kind}): produção em src/ não importa de fora de src/ (exceção exata em EXTERNAL_IMPORT_ALLOWLIST)`,
        );
      continue;
    }
    const a = layerOf(e.from),
      b = layerOf(e.to);
    if (!known(b) && !UNLAYERED_ALLOWED[e.to]) {
      violations.push(
        `${e.from} -> ${e.to} (${e.kind}): destino fora das camadas conhecidas; dependências não podem passar por módulos sem camada`,
      );
      continue;
    }
    if (a === b || !known(a)) continue;
    const allowed = layerRules[baseLayer(a)] ?? [];
    if (a.startsWith("features/") && b.startsWith("features/")) {
      const name = b.split("/")[1];
      const entry = e.to.slice(`src/features/${name}/`.length);
      if (!(publicEntries[name] ?? []).includes(entry))
        violations.push(
          `${e.from} -> ${e.to} (${e.kind}): feature ${a.split("/")[1]} importa interno de ${name}; use uma entrada pública (${(publicEntries[name] ?? ["nenhuma declarada"]).join(", ")}) ou mova a regra neutra para shared/domain`,
        );
      continue;
    }
    if (allowed.includes("*") || allowed.includes(baseLayer(b))) continue;
    violations.push(
      `${e.from} -> ${e.to} (${e.kind}): camada ${baseLayer(a)} não pode depender de ${baseLayer(b)} (permitido: ${allowed.join(", ") || "nada"})`,
    );
  }

  const runtime = graph.edges.filter((e) => e.kind === "runtime");
  for (const c of findCycles(runtime))
    violations.push(
      `ciclo de runtime: ${c.join(" <-> ")}; extraia o código compartilhado para um módulo folha`,
    );
  const featureEdges = [];
  for (const e of runtime.filter((x) => isProd(x.from) && isProd(x.to))) {
    const a = layerOf(e.from),
      b = layerOf(e.to);
    if (a?.startsWith("features/") && b?.startsWith("features/") && a !== b)
      featureEdges.push({ from: a, to: b });
  }
  for (const c of findCycles(featureEdges))
    violations.push(`ciclo de runtime entre features: ${c.join(" <-> ")}`);

  const typeEdges = graph.edges.filter((e) => e.from !== e.to);
  const typeCycles = findCycles(typeEdges).filter(
    (c) => !findCycles(runtime).some((r) => r.join() === c.join()),
  );
  return { violations, typeCycles };
}
