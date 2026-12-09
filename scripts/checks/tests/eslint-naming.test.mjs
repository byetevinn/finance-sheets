/* global process */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

const RULES = ["@typescript-eslint/naming-convention", "no-restricted-syntax"];
const eslint = new ESLint({ cwd: process.cwd() });
const lint = async (code, filePath) => {
  const [res] = await eslint.lintText(code, { filePath });
  return res.messages
    .filter((m) => RULES.includes(m.ruleId))
    .map((m) => m.message);
};

const TS = "src/shared/lib/sample.ts";
const TSX = "src/shared/ui/Sample.tsx";

test("válidos em .ts: constantes globais, camelCase, hooks, tipos, classes e contratos externos", async () => {
  const ok = [
    "export const MAX_ROWS = 3;",
    "export const userCount = 1; export function doThing(inputValue: number) { return inputValue + userCount; }",
    "export const useThing = () => 1; export type MonthKey = string; export class Store {}",
    "export interface Row { amount_cents: number; 'Estado do plano': string }",
    "export const row = { 'Estado do plano': 1, plan_state: 2, SYNTHETIC_ID: 3 };",
    "export function f(_unused: number, value: number) { return value; }",
    "declare const __APP_VERSION__: string; export const v = __APP_VERSION__;",
  ];
  for (const code of ok) assert.deepEqual(await lint(code, TS), [], code);
});

test("inválidos em .ts: PascalCase/snake/UPPER em identificadores comuns", async () => {
  const bad = [
    ["export const BadVariable = 1;", /BadVariable/],
    ["export function BadFunction() { return 1; }", /BadFunction/],
    [
      "export function f(BadParameter: number) { return BadParameter; }",
      /BadParameter/,
    ],
    [
      "export function f() { const LOCAL_LIMIT = 3; return LOCAL_LIMIT; }",
      /LOCAL_LIMIT/,
    ],
    ["export const some_value = 1;", /some_value/],
    ["export interface money_row { a: number }", /money_row/],
    ["export class bad_class {}", /bad_class/],
    ["export type bad_type = string;", /bad_type/],
  ];
  for (const [code, re] of bad)
    assert.match((await lint(code, TS)).join("\n"), re, code);
});

test("válidos em .tsx: componentes (função, arrow, null, memo), props com componente e constantes", async () => {
  const ok = [
    "export function Card() { return <div />; }",
    "export const Badge = () => <><b /></>;",
    "export function Nothing() { return null; }",
    "import { memo } from 'react'; export const Pure = memo(function Pure() { return <i />; });",
    "import type { ComponentType } from 'react'; export function Row({ icon: Icon }: { icon: ComponentType }) { return <Icon />; }",
    "import type { ComponentType } from 'react'; export const Wrap = ({ Wrapper = 'div' }: { Wrapper?: ComponentType | string }) => <Wrapper />;",
    "export const MAX_ITEMS = 3; export const itemCount = MAX_ITEMS;",
  ];
  for (const code of ok) assert.deepEqual(await lint(code, TSX), [], code);
});

test("inválidos em .tsx: PascalCase para número, função comum, arrow comum, objeto e parâmetro primitivo", async () => {
  const bad = [
    ["export const BadVariable = 1;", /valor comum não é componente/],
    ["export const BadObject = { a: 1 };", /valor comum não é componente/],
    [
      "export function BadFunction() { return 1; }",
      /Função PascalCase em \.tsx deve ser um componente/,
    ],
    [
      "export const BadArrow = () => 1;",
      /Arrow PascalCase em \.tsx deve ser um componente/,
    ],
    [
      "export function f(BadParameter: number) { return BadParameter; }",
      /tipo primitivo/,
    ],
    ["export const some_value = 1;", /some_value/],
  ];
  for (const [code, re] of bad)
    assert.match((await lint(code, TSX)).join("\n"), re, code);
});
