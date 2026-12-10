import { defineConfig, devices } from "@playwright/test";

const port = 4173;

const mobile = {
  ...devices["Desktop Chrome"],
  viewport: { width: 390, height: 844 },
  hasTouch: true,
};

// Les tests visent la page compilée (dist/), chiffrée par global-setup.ts avec
// des secrets de test puis servie par vite preview.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile",
      testIgnore: "perf.spec.ts",
      use: mobile,
    },
    {
      name: "desktop",
      testIgnore: "perf.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    // Mesure d'affichage sous ralentissement (#28), lancée seule par just perf
    {
      name: "perf",
      testMatch: "perf.spec.ts",
      use: mobile,
    },
  ],
  webServer: {
    command: `bun run preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
});
