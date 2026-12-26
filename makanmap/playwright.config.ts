import { defineConfig } from "@playwright/test";
const port = Number(process.env.E2E_PORT) || 3100;
/** Runs against a production build with its own throwaway embedded database unless E2E_DATABASE_URL is set. */
export default defineConfig({
  testDir: "tests/e2e", timeout: 60_000, workers: 1, retries: 0, reporter: "list",
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1440, height: 900 }, launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } },
  webServer: { command: `npm run setup && npm run start -- -p ${port}`, url: `http://localhost:${port}/help`, timeout: 120_000, env: { DATABASE_URL: process.env.E2E_DATABASE_URL || `pglite://./.data/e2e-${Date.now()}`, INSECURE_COOKIES: "1", ANTHROPIC_API_KEY: "" } },
});
