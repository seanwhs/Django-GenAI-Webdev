import { defaultExclude, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    css: false,
    restoreMocks: true,
    // Vitest's default include also matches *.spec.ts, which pulls the
    // Playwright specs in tests/e2e/ into the unit run and blows up with
    // "Playwright Test did not expect test.describe() to be called here".
    // Those specs belong to `npm run test:e2e` (playwright test) only.
    exclude: [...defaultExclude, "**/tests/e2e/**"],
  },
});
