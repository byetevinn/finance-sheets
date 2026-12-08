import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cspPlugin } from "./scripts/checks/csp-policy";

/** Single source of the displayed version: package.json at build time (never a remote release). */
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };
const candidate = process.env.VITE_RELEASE_CHANNEL === "candidate";

export default defineConfig({
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_CANDIDATE__: JSON.stringify(candidate),
  },
  plugins: [react(), tailwindcss(), cspPlugin()],
});
