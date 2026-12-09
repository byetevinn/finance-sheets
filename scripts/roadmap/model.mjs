import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const base = resolve("docs/governance");
export function readPlan() {
  const config = JSON.parse(
    readFileSync(resolve(base, "roadmap-config.json"), "utf8"),
  );
  const groups = config.itemFiles.map((file) => ({
    file,
    items: JSON.parse(readFileSync(resolve(base, file), "utf8")),
  }));
  return { config, groups, items: groups.flatMap((g) => g.items) };
}
export function savePlan(plan) {
  for (const { file, items } of plan.groups) {
    writeFileSync(resolve(base, file), JSON.stringify(items, null, 2) + "\n");
  }
  writeFileSync(
    resolve(base, "roadmap-config.json"),
    JSON.stringify(plan.config, null, 2) + "\n",
  );
}
function check(condition, message) {
  if (!condition) throw new Error(message);
}
export function accepted(i) {
  return (
    i.counted &&
    i.state === "CLOSED" &&
    i.stateReason === "COMPLETED" &&
    i.status === "Done"
  );
}
export function totals(plan) {
  const counted = plan.items.filter((i) => i.counted);
  const done = counted.filter(accepted);
  const sp = counted.reduce((s, i) => s + i.sp, 0);
  const acceptedSp = done.reduce((s, i) => s + i.sp, 0);
  return {
    issues: counted.length,
    acceptedIssues: done.length,
    sp,
    acceptedSp,
    scope: plan.config.baseline.sp + sp,
    done: plan.config.baseline.sp + acceptedSp,
  };
}
export function validate(plan, { snapshots = true } = {}) {
  const { config, items } = plan;
  const map = new Map(items.map((i) => [i.number, i]));
  check(map.size === items.length, "Issues duplicadas");
  check(
    config.baseline.sp === 54 && config.baseline.issues === 13,
    "Baseline MVP alterada",
  );
  const versionMap = new Map(config.versions.map((v, j) => [v.version, j]));
  check(versionMap.size === config.versions.length, "Versões duplicadas");
  check(
    new Set(config.versions.map((v) => v.milestone)).size ===
      config.versions.length,
    "Milestones duplicadas",
  );
  const listed = config.versions.flatMap((v) => v.issues);
  check(new Set(listed).size === listed.length, "Issue em mais de uma versão");
  check(
    listed.length === items.filter((i) => i.counted).length,
    "Denominador divergente",
  );
  for (const v of config.versions) {
    for (const n of v.issues) {
      check(
        map.get(n)?.counted && map.get(n)?.version === v.version,
        "Milestone divergente #" + n,
      );
    }
  }
  const maint = config.maintenance ?? [];
  const maintListed = maint.flatMap((v) => v.issues);
  check(
    new Set(maintListed).size === maintListed.length,
    "Issue de manutenção duplicada",
  );
  check(
    new Set(maint.map((v) => v.milestone)).size === maint.length &&
      maint.every((m) => {
        const version = config.versions.find(
          (v) => v.milestone === m.milestone || v.version === m.version,
        );
        return version
          ? m.incorporated === true &&
              version.milestone === m.milestone &&
              version.version === m.version
          : !m.incorporated;
      }),
    "Milestone de manutenção duplicada",
  );
  for (const v of maint)
    for (const n of v.issues)
      check(
        map.get(n)?.maintenance === v.version,
        "Manutenção divergente #" + n,
      );
  for (const i of items) {
    const entry = maint.find((v) => v.issues.includes(i.number));
    check(
      (i.maintenance ?? null) === (entry?.version ?? null),
      "Manutenção divergente #" + i.number,
    );
    if (entry)
      check(
        !i.counted && i.sp === null,
        "Manutenção não pode ter peso nem entrar no denominador #" + i.number,
      );
  }
  const statuses = [
    "Backlog",
    "Todo",
    "In progress",
    "In review",
    "Done",
    "Not planned",
    "Duplicate",
  ];
  for (const i of items) {
    check(
      ["Task", "Feature", "Bug"].includes(i.type),
      "Tipo inválido #" + i.number,
    );
    check(statuses.includes(i.status), "Status inválido #" + i.number);
    check(["OPEN", "CLOSED"].includes(i.state), "Estado inválido #" + i.number);
    check(
      i.state !== "OPEN" ||
        !["Done", "Not planned", "Duplicate"].includes(i.status),
      "Status/estado incoerente #" + i.number,
    );
    check(
      i.state !== "CLOSED" ||
        ["Done", "Not planned", "Duplicate"].includes(i.status),
      "Fechamento/status incoerente #" + i.number,
    );
    check(
      i.status !== "Done" || i.stateReason === "COMPLETED",
      "Done sem aceite #" + i.number,
    );
    if (i.counted) {
      check(
        [1, 2, 3, 5, 8, 13].includes(i.sp) && listed.includes(i.number),
        "Peso/versão inválido #" + i.number,
      );
      check(
        ["critical", "high", "medium", "low"].includes(i.priority),
        "Prioridade inválida #" + i.number,
      );
    } else
      check(
        i.sp === null && i.version === null,
        "Peso de épico/ideia #" + i.number,
      );
    check(
      new Set(i.blockedBy).size === i.blockedBy.length,
      "Dependência duplicada #" + i.number,
    );
    if (i.parent !== null)
      check(
        map.has(i.parent) && i.parent !== i.number,
        "Parent inválido #" + i.number,
      );
    for (const b of i.blockedBy) {
      const p = map.get(b);
      check(
        p?.counted &&
          ((i.counted &&
            versionMap.get(p.version) <= versionMap.get(i.version)) ||
            (i.maintenance &&
              p.version.localeCompare(i.maintenance, "en", { numeric: true }) <=
                0)),
        "Dependência futura/inexistente #" + i.number,
      );
    }
  }
  function visit(n, path, edges) {
    check(!path.has(n), "Ciclo #" + n);
    const next = new Set(path).add(n);
    for (const dep of edges(map.get(n))) visit(dep, next, edges);
  }
  for (const i of items) {
    visit(i.number, new Set(), (r) => r.blockedBy);
    visit(i.number, new Set(), (r) => (r.parent === null ? [] : [r.parent]));
  }
  const t = totals(plan);
  check(
    config.scopeChanges.reduce((s, x) => s + x.delta, 0) === t.sp,
    "Mudança de escopo não reconciliada",
  );
  if (snapshots) {
    const last = config.snapshots.at(-1);
    check(
      last?.scope === t.scope && last?.done === t.done,
      "Snapshot desatualizado",
    );
    for (const [index, point] of config.snapshots.entries()) {
      check(
        point.done >= 54 &&
          point.done <= point.scope &&
          (!index || point.date >= config.snapshots[index - 1].date),
        "Snapshot inválido",
      );
    }
  }
  return t;
}
