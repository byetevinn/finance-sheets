import test from "node:test";
import assert from "node:assert/strict";
import { readPlan, validate, accepted } from "./model.mjs";
test("baseline e roadmap aprovado", () => {
  const p = readPlan();
  const t = validate(p);
  assert.equal(t.scope, 54 + t.sp);
  assert.equal(t.issues, p.config.versions.flatMap((v) => v.issues).length);
});
test("rejeita ciclo", () => {
  const p = readPlan();
  const row = p.items.find((i) => i.counted);
  row.blockedBy = [row.number];
  assert.throws(() => validate(p), /Ciclo/);
});
test("rejeita peso em épico", () => {
  const p = readPlan();
  p.items.find((i) => !i.counted).sp = 5;
  assert.throws(() => validate(p), /Peso de épico/);
});
test("somente aceite formal conta", () => {
  const i = {
    counted: true,
    state: "CLOSED",
    stateReason: "COMPLETED",
    status: "Done",
  };
  assert.equal(accepted(i), true);
  assert.equal(accepted({ ...i, stateReason: "NOT_PLANNED" }), false);
  assert.equal(accepted({ ...i, counted: false }), false);
  assert.equal(accepted({ ...i, status: "In review" }), false);
});
