import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

/** Caminhos Git (posix) rastreados ou novos não ignorados, sem os removidos do disco. */
export function listRepoFiles(root) {
  const out = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  );
  return out
    .split("\0")
    .filter((p) => p && existsSync(`${root}/${p}`))
    .sort();
}

export const readText = (root, path) => readFileSync(`${root}/${path}`, "utf8");

export const isTestPath = (path) =>
  /\.(test|spec)\.[a-z]+$/.test(path) || /(^|\/)tests\//.test(path);

export const report = (title, violations) => {
  if (violations.length === 0) return `✔ ${title}: ok`;
  return [
    `✖ ${title}: ${violations.length} violação(ões)`,
    ...violations.map((v) => `  - ${v}`),
  ].join("\n");
};
