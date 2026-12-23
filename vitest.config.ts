import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: [
      "packages/football/tests/**/*.test.ts",
      "apps/api/tests/**/*.test.ts",
      "apps/web/tests/**/*.test.{ts,tsx}"
    ],
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 10000
  }
});
