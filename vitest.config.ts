import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // scripts/checks/tests usa node:test (executado por `pnpm check:structure`).
      exclude: [
        ...configDefaults.exclude,
        "tests/e2e/**",
        "scripts/checks/tests/**",
      ],
    },
  }),
);
