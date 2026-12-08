import process from "node:process";
import console from "node:console";
import { execFileSync } from "node:child_process";
import { readPlan, savePlan, validate } from "./model.mjs";
import { render, checkCharts } from "./render.mjs";
import { sync } from "./sync.mjs";
const plan = readPlan();
const action = process.argv[2];
const format = () =>
  execFileSync(
    "pnpm",
    [
      "exec",
      "prettier",
      "--write",
      "docs/roadmap.md",
      "docs/governance/*.json",
    ],
    { stdio: "inherit" },
  );
if (action === "sync") {
  validate(plan);
  sync(
    plan,
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  );
  validate(plan);
  savePlan(plan);
  render(plan);
  format();
} else if (action === "render") {
  validate(plan);
  render(plan);
  format();
} else if (action !== "validate" && action !== "status")
  throw new Error("Use validate, status ou sync");
const t = validate(plan);
checkCharts(plan);
console.log(
  JSON.stringify(
    {
      ...t,
      dependencies: plan.items.reduce((s, i) => s + i.blockedBy.length, 0),
    },
    null,
    2,
  ),
);
