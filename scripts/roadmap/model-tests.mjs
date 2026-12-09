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
  p.items.find((i) => !i.counted && !i.maintenance).sp = 5;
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
test("manutenção fica fora do denominador e não aceita peso", () => {
  const p = readPlan();
  const before = validate(p);
  assert.ok(p.config.maintenance.length >= 1);
  assert.equal(
    before.issues,
    p.config.versions.flatMap((v) => v.issues).length,
  );
  const item = p.items.find((i) => i.maintenance);
  item.sp = 3;
  assert.throws(() => validate(p), /Manutenção|Peso/);
});
test("manutenção exige registro na configuração", () => {
  const p = readPlan();
  p.config.maintenance = [];
  assert.throws(() => validate(p), /Manutenção divergente/);
});
test("manutenção não pode reutilizar milestone planejada", () => {
  const p = readPlan();
  p.config.maintenance[0].milestone = p.config.versions[0].milestone;
  assert.throws(() => validate(p), /Milestone de manutenção duplicada/);
});
test("manutenção incorporada compartilha apenas a versão e milestone correspondentes", () => {
  const p = readPlan();
  assert.equal(
    p.config.maintenance.find((v) => v.version === "2.3.0").incorporated,
    true,
  );
  const before = validate(p);
  const item = p.items.find((i) => i.maintenance === "2.3.0");
  assert.ok(item);
  item.state = "CLOSED";
  item.stateReason = "COMPLETED";
  item.status = "Done";
  assert.deepEqual(validate(p), before);
  p.config.maintenance.find((v) => v.version === "2.3.0").milestone =
    p.config.versions[0].milestone;
  assert.throws(() => validate(p), /Milestone de manutenção duplicada/);
});
test("manutenção listada na configuração exige item correspondente", () => {
  const p = readPlan();
  p.config.maintenance[0].issues.push(999999);
  assert.throws(() => validate(p), /Manutenção divergente #999999/);
});

test("manutenção pode depender de entregas funcionais anteriores sem peso adicional", () => {
  const p = readPlan();
  const before = validate(p);
  const item = p.items.find((i) => i.maintenance === "2.4.1");
  assert.ok(item);
  assert.deepEqual(item.blockedBy, [62, 63, 89, 90]);
  item.blockedBy = [];
  assert.deepEqual(validate(p), before);
});
test("manutenção não pode depender de entrega funcional futura", () => {
  const p = readPlan();
  const item = p.items.find((i) => i.maintenance === "2.4.1");
  assert.ok(item);
  item.blockedBy = [92];
  assert.throws(() => validate(p), /Dependência futura/);
});
