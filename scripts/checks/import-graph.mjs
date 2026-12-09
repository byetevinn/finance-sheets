import { existsSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import ts from "typescript";
import { ASSET_EXTENSIONS } from "./structure-config.mjs";

const CODE = /\.(ts|tsx|mjs|js)$/;

/** Opções de compilação reais do projeto (mesma resolução do TypeScript/Vite "Bundler"). */
export function loadCompilerOptions(root) {
  const cfg = ts.readConfigFile(join(root, "tsconfig.json"), ts.sys.readFile);
  return ts.parseJsonConfigFileContent(cfg.config, ts.sys, root).options;
}

const typeOnlyNamed = (b) =>
  b && b.elements.length > 0 && b.elements.every((e) => e.isTypeOnly);

/** Texto de um especificador estático: literal ou template sem substituições; senão null. */
const staticText = (n) =>
  n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
    ? n.text
    : null;

/** Extrai toda dependência de um arquivo: import/export-from/side-effect/dynamic/import-type/require. */
export function extractDependencies(path, text) {
  const kind = path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.ES2022,
    true,
    kind,
  );
  const deps = [];
  const add = (spec, type, form) =>
    deps.push({ spec, kind: type ? "type" : "runtime", form });
  const visit = (n) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const c = n.importClause;
      const type =
        !!c &&
        (c.isTypeOnly ||
          (!c.name &&
            c.namedBindings &&
            ts.isNamedImports(c.namedBindings) &&
            typeOnlyNamed(c.namedBindings)));
      add(n.moduleSpecifier.text, type, c ? "import" : "side-effect");
    } else if (
      ts.isExportDeclaration(n) &&
      n.moduleSpecifier &&
      ts.isStringLiteral(n.moduleSpecifier)
    ) {
      const type =
        n.isTypeOnly ||
        (n.exportClause &&
          ts.isNamedExports(n.exportClause) &&
          typeOnlyNamed(n.exportClause));
      add(n.moduleSpecifier.text, type, "reexport");
    } else if (
      ts.isImportEqualsDeclaration(n) &&
      ts.isExternalModuleReference(n.moduleReference) &&
      staticText(n.moduleReference.expression) !== null
    ) {
      add(
        staticText(n.moduleReference.expression),
        n.isTypeOnly,
        "import-equals",
      );
    } else if (ts.isCallExpression(n)) {
      const isImport = n.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire =
        ts.isIdentifier(n.expression) && n.expression.text === "require";
      const isGlob =
        ts.isPropertyAccessExpression(n.expression) &&
        ts.isMetaProperty(n.expression.expression) &&
        /^glob(Eager)?$/.test(n.expression.name.text);
      const spec = staticText(n.arguments[0]);
      if ((isImport || isRequire) && spec !== null)
        add(spec, false, isImport ? "dynamic" : "require");
      else if (isImport || isRequire || isGlob)
        deps.push({
          spec: null,
          kind: "runtime",
          form: isGlob ? "glob" : isImport ? "dynamic" : "require",
          computed: true,
        });
    } else if (
      ts.isImportTypeNode(n) &&
      ts.isLiteralTypeNode(n.argument) &&
      staticText(n.argument.literal) !== null
    ) {
      add(staticText(n.argument.literal), true, "import-type");
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return deps;
}

const hasExt = (path) => ASSET_EXTENSIONS.some((e) => path.endsWith(e));
const toPosix = (p) => p.split("\\").join("/");

/**
 * Caminho do projeto (relativo à raiz, posix) para um especificador local, ou null.
 * Cobre relativos, absolutos da raiz Vite (`/src/x.ts`), `/@fs/<abs>`, caminhos absolutos do
 * sistema dentro da raiz e sufixos `?query`/`#hash` do Vite (`?raw`, `?url`, `?inline`).
 */
function resolveLocal(root, from, spec, options) {
  const clean = spec.replace(/[?#].*$/, "");
  const isAbs = /^([/\\]|[A-Za-z]:[/\\])/.test(clean);
  const absolute = clean.startsWith("/@fs/") ? clean.slice(4) : clean;
  // Candidatos absolutos no disco: raiz Vite (`/src/x`) e caminho real do sistema.
  const candidates = !isAbs
    ? [join(dirname(join(root, from)), clean)]
    : [join(root, absolute), absolute];
  for (const c of candidates) {
    const rel = toPosix(relative(root, c));
    if (rel.startsWith("..") || /^[A-Za-z]:/.test(rel)) continue; // fora do projeto
    const hit = ts.resolveModuleName(
      !isAbs ? clean : c,
      join(root, from),
      options,
      ts.sys,
    ).resolvedModule;
    if (hit && !hit.isExternalLibraryImport)
      return posix.normalize(toPosix(relative(root, hit.resolvedFileName)));
    if (hasExt(clean) && existsSync(c)) return posix.normalize(rel);
  }
  return null;
}

/**
 * Grafo de dependências entre arquivos do projeto.
 * @returns {{edges:{from:string,to:string,kind:'runtime'|'type',form:string}[], unresolved:{from:string,spec:string}[], computed:{from:string,form:string}[], files:string[]}}
 */
export function buildGraph(root, paths, readText, options) {
  const files = new Set(paths);
  const edges = [];
  const unresolved = [];
  const computed = [];
  for (const from of paths.filter((p) => CODE.test(p))) {
    for (const dep of extractDependencies(from, readText(from))) {
      if (dep.computed) {
        computed.push({ from, form: dep.form });
        continue;
      }
      const local = /^([./\\]|[A-Za-z]:[/\\])/.test(dep.spec);
      let to = null;
      if (local) to = resolveLocal(root, from, dep.spec, options);
      else {
        // Pacote ou alias de `paths`: resolução do TypeScript; pacotes externos ficam fora do grafo.
        const hit = ts.resolveModuleName(
          dep.spec,
          join(root, from),
          options,
          ts.sys,
        ).resolvedModule;
        if (hit && !hit.isExternalLibraryImport)
          to = posix.normalize(toPosix(relative(root, hit.resolvedFileName)));
      }
      if (to && files.has(to))
        edges.push({ from, to, kind: dep.kind, form: dep.form });
      else if (local) unresolved.push({ from, spec: dep.spec });
    }
  }
  return { edges, unresolved, computed, files: paths };
}
