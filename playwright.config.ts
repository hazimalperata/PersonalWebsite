import { defineConfig, devices } from "@playwright/test";
/** Several checkouts can run side by side: E2E_PORT picks the port this one builds on and serves from. */
const PORT = Number(process.env.E2E_PORT ?? 3210);

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  webServer: { command: `yarn start -p ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 120_000 },
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
