import { defineConfig } from "@playwright/test";

const port = Number(process.env.WEBSITE_TEST_PORT || 4173);

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  outputDir: ".test-artifacts/results",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:" + port, viewport: { width: 1440, height: 900 } },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({ name: browserName, use: { browserName } })),
  webServer: {
    command: "pnpm build && pnpm preview --host 127.0.0.1 --port " + port + " --strictPort",
    url: "http://127.0.0.1:" + port,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
