import ts from "typescript";

const WRAPPERS = new Set(["memo", "forwardRef", "lazy"]);
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;

const any = (root, pred) => {
  let found = false;
  const visit = (n) => {
    if (found) return;
    if (pred(n)) found = true;
    else ts.forEachChild(n, visit);
  };
  visit(root);
  return found;
};
const isJsx = (n) =>
  ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n);
const isCreateElement = (n) =>
  ts.isCallExpression(n) &&
  ((ts.isIdentifier(n.expression) && n.expression.text === "createElement") ||
    (ts.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === "createElement"));
const returnsNull = (n) =>
  (ts.isReturnStatement(n) &&
    n.expression?.kind === ts.SyntaxKind.NullKeyword) ||
  (ts.isArrowFunction(n) && n.body.kind === ts.SyntaxKind.NullKeyword);

/** Corpo de função que produz elemento React: JSX, createElement ou `return null`. */
const rendersElement = (fn) =>
  !!fn.body && any(fn, (n) => isJsx(n) || isCreateElement(n) || returnsNull(n));

function expressionIsComponent(e) {
  if (!e) return false;
  if (ts.isParenthesizedExpression(e))
    return expressionIsComponent(e.expression);
  if (ts.isArrowFunction(e) || ts.isFunctionExpression(e))
    return rendersElement(e);
  if (ts.isCallExpression(e)) {
    const callee = ts.isPropertyAccessExpression(e.expression)
      ? e.expression.name.text
      : ts.isIdentifier(e.expression)
        ? e.expression.text
        : "";
    return WRAPPERS.has(callee);
  }
  return false;
}

function classIsComponent(c) {
  const extendsReact = c.heritageClauses?.some(
    (h) => h.token === ts.SyntaxKind.ExtendsKeyword,
  );
  return (
    !!extendsReact &&
    c.members.some(
      (m) => ts.isMethodDeclaration(m) && m.name.getText() === "render",
    )
  );
}

/**
 * Nomes de componentes React *declarados* no módulo e exportados (valor, não tipo).
 * Um componente é uma função/classe/wrapper (memo, forwardRef, lazy) que renderiza JSX, createElement
 * ou null; o nome PascalCase sozinho não basta. Reexports (`export { X } from`) não declaram
 * componente e não contam: módulos só de reexport usam kebab-case.
 */
export function exportedComponents(text) {
  const sf = ts.createSourceFile(
    "m.tsx",
    text,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX,
  );
  const local = new Map(); // nome local -> é componente
  const exportedNames = new Set();
  let defaultComponent = false;
  const hasExport = (n) =>
    n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const hasDefault = (n) =>
    n.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  for (const s of sf.statements) {
    if (ts.isFunctionDeclaration(s)) {
      const isComp = rendersElement(s);
      if (s.name) local.set(s.name.text, isComp);
      if (hasExport(s) && hasDefault(s) && isComp) defaultComponent = true;
      if (hasExport(s) && !hasDefault(s) && s.name)
        exportedNames.add(s.name.text);
    } else if (ts.isClassDeclaration(s)) {
      const isComp = classIsComponent(s);
      if (s.name) local.set(s.name.text, isComp);
      if (hasExport(s) && hasDefault(s) && isComp) defaultComponent = true;
      if (hasExport(s) && !hasDefault(s) && s.name)
        exportedNames.add(s.name.text);
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations)
        if (ts.isIdentifier(d.name)) {
          local.set(d.name.text, expressionIsComponent(d.initializer));
          if (hasExport(s)) exportedNames.add(d.name.text);
        }
    } else if (
      ts.isExportDeclaration(s) &&
      !s.moduleSpecifier &&
      !s.isTypeOnly &&
      s.exportClause &&
      ts.isNamedExports(s.exportClause)
    ) {
      for (const e of s.exportClause.elements)
        if (!e.isTypeOnly) exportedNames.add((e.propertyName ?? e.name).text);
    } else if (ts.isExportAssignment(s) && ts.isIdentifier(s.expression)) {
      if (local.get(s.expression.text)) defaultComponent = true;
    }
  }
  const names = [...exportedNames].filter(
    (n) => local.get(n) && PASCAL.test(n) && n !== n.toUpperCase(),
  );
  return { names, defaultComponent };
}

export const exportsComponent = (text) => {
  const r = exportedComponents(text);
  return r.names.length > 0 || r.defaultComponent;
};
