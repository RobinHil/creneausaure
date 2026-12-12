import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// #69, D034: l'axe des vues jour et semaine prend toute la hauteur sous l'en-tête. Démonstration,
// mercredi 9 décembre: axe de 8:00 à 20:00; mercredi 16: de 7:00 à 00:00 (Veille CERT, Nuit de
// l'info); dimanche 13: aucun cours.
const WEDNESDAY = "2026-12-09T10:30:00+01:00";

const portrait = {
  "mobile portrait": { width: 390, height: 844 },
  "mobile 360": { width: 360, height: 640 },
  "mobile étroit": { width: 320, height: 568 },
};
const desktop = {
  large: { width: 1440, height: 900 },
  "plein écran": { width: 1920, height: 1080 },
  moyen: { width: 1024, height: 768 },
  "écran bas": { width: 1366, height: 650 },
};

async function open(page: Page, view: "day" | "week", now = WEDNESDAY) {
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [VIEW_KEY, view]);
  await unlock(page);
  await expect(passwordField(page)).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("listitem").getByRole("button").first(),
  ).toBeVisible();
  await settled(page);
}

/** Hauteur de la page et lignes de l'axe, dans la fenêtre. */
function measure(page: Page) {
  return page.locator("html").evaluate((root) => {
    const lines = [...root.querySelectorAll("main div.border-dashed")].map(
      (line) => line.getBoundingClientRect().top,
    );
    return {
      scrollHeight: root.scrollHeight,
      axisTop: Math.min(...lines),
      axisBottom: Math.max(...lines),
    };
  });
}

/** Hauteur de la carte d'un cours, en px. */
const cardHeight = async (page: Page, name: string) =>
  (await page.getByRole("button", { name: new RegExp(`^${name}`) }).boundingBox())!.height;

test.describe("pleine hauteur", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  for (const [format, viewport] of Object.entries({ ...desktop, ...portrait })) {
    for (const view of ["day", "week"] as const) {
      test(`${format}, vue ${view === "day" ? "jour" : "semaine"}: l'axe remplit l'écran, sans défilement`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await open(page, view);
        const { scrollHeight, axisBottom } = await measure(page);
        expect(scrollHeight).toBe(viewport.height);
        // La ligne de 20:00 tombe au bas de l'écran, son heure (8 px sous la ligne) comprise.
        expect(axisBottom).toBeGreaterThan(viewport.height - 24);
        expect(axisBottom).toBeLessThanOrEqual(viewport.height - 8);
        const main = page.getByRole("main");
        await expect(main.getByText("8:00", { exact: true })).toBeInViewport();
        await expect(main.getByText("20:00", { exact: true })).toBeInViewport();
        await expect(main.getByText("21:00", { exact: true })).toHaveCount(0);
      });
    }
  }

  test("mobile paysage: l'axe garde 432 px et la page défile", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, "day");
    const { scrollHeight, axisTop, axisBottom } = await measure(page);
    expect(axisBottom - axisTop).toBeCloseTo(432, -0.5);
    expect(scrollHeight).toBeGreaterThan(390);
  });

  test("l'axe s'étend aux cours du jour: de 7:00 à 00:00 le mercredi 16", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "day", "2026-12-16T10:00:00+01:00");
    const main = page.getByRole("main");
    await expect(main.getByText("7:00", { exact: true })).toBeInViewport();
    await expect(main.getByText("00:00", { exact: true })).toBeInViewport();
    await expect(main.getByText("24:00", { exact: true })).toHaveCount(0);
    expect((await measure(page)).scrollHeight).toBe(844);
  });

  test("un redimensionnement recalcule l'échelle, sans défilement", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "day");
    const tall = await cardHeight(page, "Cyber, Réseaux avancés");
    await page.setViewportSize({ width: 390, height: 700 });
    await expect.poll(() => cardHeight(page, "Cyber, Réseaux avancés")).toBeLessThan(tall - 10);
    expect((await measure(page)).scrollHeight).toBe(700);
    // Rotation: le paysage garde sa hauteur minimale et défile.
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => (await measure(page)).scrollHeight).toBeGreaterThan(390);
  });

  test("une carte de 30 minutes garde 26 px, titre et heure de début, sur le plus petit écran", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, "day", "2026-12-10T11:00:00+01:00");
    expect(await cardHeight(page, "Cyber, Point tutorat")).toBe(26);
    await expect(page.getByText("Point tutorat", { exact: true })).toBeVisible();
  });

  test("l'état vide remplit l'écran, dino de 100 px sur un écran bas", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, "day", "2026-12-13T18:00:00+01:00");
    await page.getByRole("button", { name: "Jour précédent" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("dimanche 13 décembre");
    await settled(page);
    const text = page.getByRole("main").getByText("Rien aujourd'hui.");
    await expect(text).toBeInViewport();
    expect((await measure(page)).scrollHeight).toBe(568);
    // Le dino prend toute sa place, réduite à son minimum de 100 px.
    const dino = page.getByRole("main").locator(".dino-place > svg").last();
    expect((await dino.boundingBox())!.width).toBe(100);
  });
});
