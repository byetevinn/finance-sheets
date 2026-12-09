import {
  LIMIT_EXCEPTIONS,
  LIMIT_EXTENSIONS,
  LIMIT_ROOTS,
  LINE_LIMITS,
} from "./structure-config.mjs";
import { isTestPath } from "./lib/files.mjs";

export const inLimitScope = (path) =>
  LIMIT_ROOTS.some((r) => path.startsWith(r)) &&
  LIMIT_EXTENSIONS.some((e) => path.endsWith(e));

const countLines = (text) =>
  text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);

/**
 * @param {string[]} paths
 * @param {(p:string)=>string} readText
 * @param {Record<string,{limit:number,reason:string}>} [exceptions]
 */
export function checkLimits(paths, readText, exceptions = LIMIT_EXCEPTIONS) {
  const violations = [];
  for (const p of paths.filter(inLimitScope)) {
    const test = isTestPath(p);
    const base = test ? LINE_LIMITS.test : LINE_LIMITS.implementation;
    const exc = exceptions[p];
    const limit = exc ? exc.limit : base;
    const lines = countLines(readText(p));
    if (lines > limit)
      violations.push(
        `${p}: ${lines} linhas > ${limit} (${test ? "teste" : "implementação"}); divida por responsabilidade${exc ? " (exceção já usada)" : ""}`,
      );
  }
  return violations;
}
