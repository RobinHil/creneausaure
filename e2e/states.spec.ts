import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { PLAIN_PAGE_ENV } from "./test-secrets.ts";
import { dayView, expectDecrypted, unlock } from "./unlock.ts";

// Dinos de la page (src/components/Dinos.tsx): seuls SVG décoratifs hors icônes Lucide (24x24).
const DINOS = 'svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])';
const LOADING = "Ouverture de l'EDT...";

/** Dessin de chaque dino visible, sans ses identifiants de clipPath. */
function species(page: Page): Promise<string[]> {
  return page
    .locator(DINOS)
    .filter({ visible: true })
    .evaluateAll((svgs) =>
      svgs.map((svg) => svg.innerHTML.replace(/ (id|clip-path)="[^"]*"/g, "")),
    );
}

test.describe("état vide", () => {
  test.beforeEach(async ({ page }) => {
    // Dimanche 13 décembre: aucune des deux classes n'a cours.
    await page.clock.setFixedTime(new Date("2026-12-13T18:00:00+01:00"));
    await dayView(page);
    await unlock(page);
    await page.getByRole("button", { name: "Jour précédent" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("dimanche 13 décembre");
  });

  test("parcours 9: grand dino endormi centré, titre en Bagel et une phrase", async ({ page }) => {
    const main = page.getByRole("main");
    const heading = main.getByText("Rien aujourd'hui.");
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS("font-family", /Bagel Fat One/);
    await expect(main.getByText("Le créneausaure fait la sieste")).toBeVisible();
    await expect(main.getByRole("listitem")).toHaveCount(0);

    const dino = main.locator(DINOS).filter({ visible: true }).last();
    const box = (await dino.boundingBox())!;
    expect(box.width).toBe(150);
    expect(box.height).toBe(150);
    // Centré sous les deux colonnes: au milieu de la vue jour, à un pixel près.
    const area = (await main.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - (area.x + area.width / 2))).toBeLessThanOrEqual(1);
    // Endormi: yeux fermés, sans reflet blanc.
    expect(await dino.locator('circle[fill="#fff"]').count()).toBe(0);
  });

  test("le grand dino est tiré sans doublon avec les autres dinos de l'écran", async ({ page }) => {
    const drawn = await species(page);
    expect(drawn.length).toBeGreaterThanOrEqual(3);
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});

test.describe("chargement", () => {
  /** Page déchiffrée dont le script de l'application ne s'exécute pas: React n'est pas monté. */
  async function openBeforeMount(page: Page) {
    const plain = await readFile(process.env[PLAIN_PAGE_ENV]!, "utf8");
    const unmounted = plain.replace('<script type="module"', '<script type="text/plain"');
    expect(unmounted).not.toBe(plain);
    await page.route(
      (url) => url.pathname === "/",
      (route) => route.fulfill({ contentType: "text/html", body: unmounted }),
    );
    await page.goto("/");
  }

  const skeletons = (page: Page) => page.locator("main .border-dashed.border-encre-douce");

  test("squelettes tiretés et un dino avec le message avant le montage de React", async ({
    page,
  }) => {
    await openBeforeMount(page);
    await expect(page.getByRole("status")).toHaveText(LOADING);
    await expect(skeletons(page)).toHaveCount(6);
    for (const skeleton of await skeletons(page).all()) {
      await expect(skeleton).toBeVisible();
      await expect(skeleton).toHaveCSS("border-top-style", "dashed");
    }
    await expect(page.locator("[data-loading-dino]").filter({ visible: true })).toHaveCount(1);
    await expect(skeletons(page).first()).not.toHaveCSS("animation-name", "none");
  });

  test("sans animation avec prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openBeforeMount(page);
    await expect(page.getByRole("status")).toHaveText(LOADING);
    const animated = await page
      .locator("body *")
      .evaluateAll(
        (elements) =>
          elements.filter(
            (el) => el.ownerDocument.defaultView!.getComputedStyle(el).animationName !== "none",
          ).length,
      );
    expect(animated).toBe(0);
  });

  test("la vue remplace l'attente une fois la page déchiffrée", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);
    await expect(page.getByText(LOADING)).toHaveCount(0);
    await expect(page.locator("[data-loading-dino]")).toHaveCount(0);
  });
});
