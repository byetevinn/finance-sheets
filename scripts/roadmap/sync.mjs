import { execFileSync } from "node:child_process";
import { validate, totals } from "./model.mjs";

const api = (args) =>
  JSON.parse(
    execFileSync("gh", ["api", ...args], {
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    }),
  );
const ordered = (a) => [...a].sort((x, y) => x - y).join(",");
export function sync(plan, date) {
  const repo = plan.config.repository;
  const [owner, name] = repo.split("/");
  const versionMap = new Map(
    plan.config.versions.map((v) => [v.version, v.milestone]),
  );
  const maintenanceMap = new Map(
    (plan.config.maintenance ?? []).map((v) => [v.version, v.milestone]),
  );
  const live = [];
  for (let page = 1; ; page++) {
    const batch = api([
      "repos/" + repo + "/issues?state=open&per_page=100&page=" + page,
    ]);
    live.push(...batch.filter((x) => !x.pull_request));
    if (batch.length < 100) break;
  }
  const known = new Set(plan.items.map((i) => i.number));
  const unknown = live.filter((i) => !known.has(i.number));
  if (unknown.length)
    throw new Error(
      "Issues abertas sem classificação: " +
        unknown.map((i) => i.number).join(", "),
    );
  const results = {};
  for (let start = 0; start < plan.items.length; start += 10) {
    const fields = plan.items
      .slice(start, start + 10)
      .map(
        (i) =>
          "i" +
          i.number +
          ":issue(number:" +
          i.number +
          ") { number title state stateReason status{name} issueType{name} parent{number} blockedBy(first:100){nodes{number} pageInfo{hasNextPage}} milestone{number} assignees(first:10){nodes{login}} labels(first:100){nodes{name}} }",
      )
      .join(" ");
    const query =
      "query { repository(owner:" +
      JSON.stringify(owner) +
      ", name:" +
      JSON.stringify(name) +
      "){" +
      fields +
      "} }";
    const result = api(["graphql", "-f", "query=" + query]);
    if (result.errors)
      throw new Error("Falha GraphQL: " + JSON.stringify(result.errors));
    Object.assign(results, result.data.repository);
  }
  for (const i of plan.items) {
    const r = results["i" + i.number];
    const labels = r?.labels.nodes.map((x) => x.name) ?? [];
    const sp = labels.filter((l) => l.startsWith("sp:"));
    const priority = labels.filter((l) => l.startsWith("priority:"));
    if (
      !r ||
      r.blockedBy.pageInfo.hasNextPage ||
      r.issueType?.name !== i.type ||
      (r.milestone?.number ?? null) !==
        (i.version
          ? versionMap.get(i.version)
          : i.maintenance
            ? maintenanceMap.get(i.maintenance)
            : null) ||
      (r.parent?.number ?? null) !== i.parent ||
      ordered(r.blockedBy.nodes.map((x) => x.number)) !==
        ordered(i.blockedBy) ||
      !r.assignees.nodes.some((a) => a.login === owner) ||
      !labels.includes("domain:" + i.domain) ||
      sp.join(",") !== (i.sp ? "sp:" + i.sp : "") ||
      priority.join(",") !== (i.priority ? "priority:" + i.priority : "")
    ) {
      throw new Error(
        "Metadados divergentes #" +
          i.number +
          "; reconciliar explicitamente antes de sincronizar.",
      );
    }
    Object.assign(i, {
      title: r.title,
      status: r.status.name,
      state: r.state,
      stateReason: r.stateReason,
    });
  }
  const t = validate(plan, { snapshots: false });
  const last = plan.config.snapshots.at(-1);
  if (last.scope !== t.scope || last.done !== t.done) {
    plan.config.snapshots.push({
      date,
      scope: t.scope,
      done: t.done,
      note: "Observação GitHub; aceite formal e escopo aprovado.",
    });
  }
  return totals(plan);
}
