import { defineConfig, devices } from "@playwright/test";
const development = process.env.NASAQ_E2E_DEV === "1";
const baseURL = "http://127.0.0.1:4318";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  // Bound local browser load; higher concurrency remains an explicit stress run.
  workers: 2,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: development ? "npm run dev" : "npm run build && npm start",
    env: { NASAQ_PORT: "4318" },
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
