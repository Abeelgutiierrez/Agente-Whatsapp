import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      DEMO_DB_PATH: "./data/e2e.db",
      NEXT_DIST_DIR: ".next-e2e",
      // Las pruebas abren muchas sesiones desde la misma IP.
      DEMO_SESSIONS_PER_IP_HOUR: "10000",
      LEAD_WEBHOOK_URL: "",
      RESEND_API_KEY: "",
      METRICS_DB_PATH: "./data/e2e-metrics.db",
      METRICS_PASSWORD: "clave-de-prueba",
    },
    timeout: 120000,
  },
});
