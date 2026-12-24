import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: [
      "packages/mcp-audit/**/*.test.ts",
      "packages/football/tests/**/*.test.ts",
      "apps/api/tests/**/*.test.ts",
      "apps/web/tests/**/*.test.{ts,tsx}"
    ],
    clearMocks: true,
    // Bound concurrent jsdom/browser/stdio workers on the shared Windows host.
    maxWorkers: 2,
    restoreMocks: true,
    testTimeout: 10000
  }
});
