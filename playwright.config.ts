import { defineConfig, devices } from "@playwright/test";

const npm = process.platform === "win32"
  ? "npm.cmd"
  : "npm";

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: [
    ["list"],
    ["html", { open: "never" }]
  ],
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 1 : undefined,
  globalTimeout: 600000,
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: `${npm} --workspace @s3t-pulse/web run dev -- --strictPort`,
    url: "http://127.0.0.1:5173",
    env: {
      VITE_AUTH_MODE: "mock",
      VITE_SENTRY_DSN: "",
      VITE_PUSHER_KEY: " ",
      VITE_PUSHER_CLUSTER: " "
    },
    reuseExistingServer: false,
    timeout: 30000
  }
});
