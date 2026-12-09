import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * Convenções internas (docs/architecture/organization.md): camelCase para funções/variáveis/parâmetros,
 * PascalCase para tipos/classes/componentes, UPPER_SNAKE_CASE para constantes globais. Propriedades de
 * objeto não são verificadas: refletem schema da planilha, chaves de tradução/armazenamento e APIs externas.
 */
const namingConvention = [
  "error",
  { selector: "typeLike", format: ["PascalCase"] },
  {
    // Globais injetadas pelo Vite `define` (vite.config.ts): nomes são contrato do bundler.
    selector: "variable",
    format: null,
    filter: { regex: "^__APP_(VERSION|CANDIDATE)__$", match: true },
  },
  {
    selector: "variable",
    format: ["camelCase", "PascalCase", "UPPER_CASE"],
    leadingUnderscore: "allow",
  },
  {
    selector: "function",
    format: ["camelCase", "PascalCase"],
    leadingUnderscore: "allow",
  },
  {
    selector: "parameter",
    format: ["camelCase", "PascalCase"],
    leadingUnderscore: "allow",
  },
];

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}", "tests/**/*.{ts,tsx}", "scripts/**/*.ts"],
    rules: { "@typescript-eslint/naming-convention": namingConvention },
  },
);
