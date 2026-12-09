import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readAppVersion } from "../dev/app-version-plugin";

const dirs: string[] = [];
const project = (version: string) => {
  const dir = mkdtempSync(join(tmpdir(), "fs-version-"));
  dirs.push(dir);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ version }));
  return dir;
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true })));

describe("readAppVersion", () => {
  it("lê o package.json efetivo a cada chamada (edição ou troca de branch)", () => {
    const dir = project("2.4.2");
    expect(readAppVersion(dir, {}).version).toBe("2.4.2");
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ version: "2.5.0" }),
    );
    expect(readAppVersion(dir, {}).version).toBe("2.5.0");
  });

  it("marca candidato só por canal explícito, mantendo a versão efetiva", () => {
    const dir = project("2.5.0");
    expect(readAppVersion(dir, {}).candidate).toBe(false);
    const info = readAppVersion(dir, { VITE_RELEASE_CHANNEL: "candidate" });
    expect(info).toEqual({ version: "2.5.0", candidate: true });
  });

  it("falha explicitamente sem versão", () => {
    const dir = project("x");
    writeFileSync(join(dir, "package.json"), "{}");
    expect(() => readAppVersion(dir, {})).toThrow(/version/);
  });
});
