import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cspPlugin } from "./scripts/checks/csp-policy";
import { appVersionPlugin } from "./scripts/dev/app-version-plugin";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), cspPlugin(), appVersionPlugin()],
});
