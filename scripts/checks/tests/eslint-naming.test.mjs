/* global process */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

const lint = async (code, filePath) => {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [res] = await eslint.lintText(code, { filePath });
  return res.messages
    .filter((m) => m.ruleId === "@typescript-eslint/naming-convention")
    .map((m) => m.message);
};

test("convenção interna: nomes válidos e contratos externos passam", async () => {
  const ok = [
    "export const MAX_ROWS = 3;",
    "const someValue = 1; export function doThing(inputValue: number) { return inputValue + someValue; }",
    "export function Card() { return null; } export interface CardProps { amount_cents: number }",
    "export const useThing = () => 1; export type MonthKey = string;",
    "const row = { 'Estado do plano': 1, plan_state: 2 }; export default row;",
    "export const unused = 1; declare const __APP_VERSION__: string; export const v = __APP_VERSION__;",
  ];
  for (const code of ok)
    assert.deepEqual(await lint(code, "src/shared/lib/sample.tsx"), [], code);
});

test("convenção interna: nomes fora do padrão falham", async () => {
  const bad = [
    ["export const some_value = 1;", /some_value/],
    ["export function Do_thing() { return 1; }", /Do_thing/],
    ["export interface money_row { a: number }", /money_row/],
    [
      "export function f(Input_value: number) { return Input_value; }",
      /Input_value/,
    ],
  ];
  for (const [code, re] of bad)
    assert.match(
      (await lint(code, "src/shared/lib/sample.ts")).join("\n"),
      re,
      code,
    );
});
