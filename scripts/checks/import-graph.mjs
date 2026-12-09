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
      ts.isStringLiteral(n.moduleReference.expression)
    ) {
      add(n.moduleReference.expression.text, n.isTypeOnly, "import-equals");
    } else if (
      ts.isCallExpression(n) &&
      n.arguments[0] &&
      ts.isStringLiteral(n.arguments[0])
    ) {
      if (n.expression.kind === ts.SyntaxKind.ImportKeyword)
        add(n.arguments[0].text, false, "dynamic");
      else if (ts.isIdentifier(n.expression) && n.expression.text === "require")
        add(n.arguments[0].text, false, "require");
    } else if (
      ts.isImportTypeNode(n) &&
      ts.isLiteralTypeNode(n.argument) &&
      ts.isStringLiteral(n.argument.literal)
    ) {
      add(n.argument.literal.text, true, "import-type");
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return deps;
}

/**
 * Grafo de dependências entre arquivos do projeto.
 * @returns {{edges:{from:string,to:string,kind:'runtime'|'type',form:string}[], unresolved:{from:string,spec:string}[]}}
 */
export function buildGraph(root, paths, readText, options) {
  const files = new Set(paths);
  const edges = [];
  const unresolved = [];
  for (const from of paths.filter((p) => CODE.test(p))) {
    for (const dep of extractDependencies(from, readText(from))) {
      const abs = join(root, from);
      const hit = ts.resolveModuleName(
        dep.spec,
        abs,
        options,
        ts.sys,
      ).resolvedModule;
      let to =
        hit && !hit.isExternalLibraryImport
          ? posix.normalize(
              relative(root, hit.resolvedFileName).split("\\").join("/"),
            )
          : null;
      if (
        !to &&
        dep.spec.startsWith(".") &&
        ASSET_EXTENSIONS.some((e) => dep.spec.endsWith(e))
      ) {
        const candidate = posix.normalize(posix.join(dirname(from), dep.spec));
        if (existsSync(join(root, candidate))) to = candidate;
      }
      if (to && files.has(to))
        edges.push({ from, to, kind: dep.kind, form: dep.form });
      else if (!hit && dep.spec.startsWith("."))
        unresolved.push({ from, spec: dep.spec });
    }
  }
  return { edges, unresolved };
}
