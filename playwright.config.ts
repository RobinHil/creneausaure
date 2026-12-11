import { defineConfig, devices } from "@playwright/test";

// E2E_PORT sépare les copies de travail qui lancent leurs e2e en même temps (#97)
const port = Number(process.env.E2E_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`E2E_PORT invalide: ${process.env.E2E_PORT}`);
}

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
      testIgnore: ["perf.spec.ts", "motion-perf.spec.ts", "screenshots.spec.ts"],
      use: mobile,
    },
    {
      name: "desktop",
      testIgnore: ["perf.spec.ts", "motion-perf.spec.ts", "screenshots.spec.ts"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    // Mesures d'affichage (#28) et de fluidité (#77) sous ralentissement, lancées par just perf
    {
      name: "perf",
      testMatch: ["perf.spec.ts", "motion-perf.spec.ts"],
      use: mobile,
    },
    // Captures du manifeste (public/screenshot-*.png), régénérées par just screenshots
    {
      name: "screenshots",
      testMatch: "screenshots.spec.ts",
      use: devices["Desktop Chrome"],
    },
  ],
  webServer: {
    command: `bun run preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    // Un serveur déjà présent sur ce port peut venir d'une autre copie: échec explicite
    reuseExistingServer: false,
  },
});
