import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "apps/api/tests/endorsement.mongo.spec.ts"
    ],
    fileParallelism: false,
    maxWorkers: 1,
    restoreMocks: true,
    testTimeout: 180000,
    hookTimeout: 20000
  }
});
