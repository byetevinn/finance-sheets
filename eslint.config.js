import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * Convenções internas (docs/architecture/organization.md): camelCase para funções/variáveis/parâmetros,
 * PascalCase para tipos/classes/componentes, UPPER_SNAKE_CASE para constantes globais. Propriedades de
 * objeto não são verificadas: refletem schema da planilha, chaves de tradução/armazenamento e APIs externas.
 */
const typeLike = { selector: "typeLike", format: ["PascalCase"] };
const viteGlobals = {
  // Globais injetadas pelo Vite `define` (vite.config.ts): nomes são contrato do bundler.
  selector: "variable",
  format: null,
  filter: { regex: "^__APP_(VERSION|CANDIDATE)__$", match: true },
};
const common = (component) => [
  typeLike,
  viteGlobals,
  // Constantes globais reais (escopo de módulo, const): UPPER_SNAKE_CASE permitido.
  {
    selector: "variable",
    modifiers: ["global", "const"],
    format: component
      ? ["camelCase", "UPPER_CASE", "PascalCase"]
      : ["camelCase", "UPPER_CASE"],
    leadingUnderscore: "allow",
  },
  {
    selector: "variable",
    format: component ? ["camelCase", "PascalCase"] : ["camelCase"],
    leadingUnderscore: "allow",
  },
  {
    selector: "function",
    format: component ? ["camelCase", "PascalCase"] : ["camelCase"],
    leadingUnderscore: "allow",
  },
  {
    // Em .tsx, parâmetros/props podem receber componentes (`icon: Icon`, `Wrap = Default`);
    // primitivos em PascalCase são barrados por `tsxComponentGuards`.
    selector: "parameter",
    format: component ? ["camelCase", "PascalCase"] : ["camelCase"],
    leadingUnderscore: "allow",
  },
];

const P = "[a-z0-9]"; // PascalCase real: 2ª letra minúscula/dígito (exclui UPPER_CASE)
const pascalId = `[id.name=/^[A-Z]${P}/]`;
const noJsx = ":not(:has(JSXElement, JSXFragment, Literal[raw=null]))";
/**
 * .tsx: PascalCase só para componentes. Sem análise de tipos, a regra é estrutural: função/arrow
 * PascalCase deve renderizar JSX ou null; variável PascalCase não pode ser literal, objeto ou
 * expressão; parâmetro PascalCase não pode ter tipo primitivo. Limite documentado em organization.md.
 */
const tsxComponentGuards = [
  {
    selector: `FunctionDeclaration${pascalId}${noJsx}`,
    message:
      "Função PascalCase em .tsx deve ser um componente (JSX ou null); use camelCase.",
  },
  {
    selector: `VariableDeclarator${pascalId}[init.type=ArrowFunctionExpression]${noJsx}`,
    message:
      "Arrow PascalCase em .tsx deve ser um componente (JSX ou null); use camelCase.",
  },
  {
    selector: `VariableDeclarator${pascalId}[init.type=/^(Literal|TemplateLiteral|ObjectExpression|ArrayExpression|BinaryExpression|UnaryExpression)$/]`,
    message:
      "Variável com valor comum não é componente: use camelCase ou UPPER_SNAKE_CASE.",
  },
  {
    selector: `Identifier[name=/^[A-Z]${P}/][typeAnnotation.typeAnnotation.type=/^TS(Number|String|Boolean|BigInt)Keyword$/]`,
    message: "Parâmetro/variável de tipo primitivo deve ser camelCase.",
  },
];

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.ts"],
    rules: {
      "@typescript-eslint/naming-convention": ["error", ...common(false)],
    },
  },
  {
    files: ["src/**/*.tsx", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/naming-convention": ["error", ...common(true)],
      "no-restricted-syntax": ["error", ...tsxComponentGuards],
    },
  },
);
