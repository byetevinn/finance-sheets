/* global process, console */
// Local, on-demand, demo-only preview for owner homologation (#116).
// Process env wins over .env files in Vite, so empty values guarantee no real IDs are bundled.
import { spawnSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";

const out = ".homolog-dist";
const env = {
  ...process.env,
  VITE_GOOGLE_CLIENT_ID: "",
  VITE_SPREADSHEET_ID: "",
};
const run = (args, opts) => spawnSync("pnpm", ["exec", "vite", ...args], opts);
const build = run(["build", "--outDir", out], { stdio: "inherit", env });
if (build.status !== 0) process.exit(build.status ?? 1);
const server = spawn(
  "pnpm",
  [
    "exec",
    "vite",
    "preview",
    "--outDir",
    out,
    "--host",
    "127.0.0.1",
    "--port",
    "4173",
    "--strictPort",
  ],
  { stdio: "inherit", env },
);
const stop = () => {
  server.kill();
  rmSync(out, { recursive: true, force: true });
};
process.on("SIGINT", () => {
  stop();
  console.log("\nPreview encerrado.");
  process.exit(0);
});
process.on("SIGTERM", () => {
  stop();
  process.exit(0);
});
server.on("exit", (code) => {
  rmSync(out, { recursive: true, force: true });
  process.exit(code ?? 0);
});
