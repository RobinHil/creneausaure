import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { PLAIN_PAGE_ENV } from "./test-secrets.ts";
import { dayView, expectDecrypted, settled, unlock } from "./unlock.ts";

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

/** Espèce de chaque dino affiché: cadre et premier tracé, que l'humeur ne change pas. */
function kindsOf(page: Page): Promise<string[]> {
  return page
    .locator(DINOS)
    .filter({ visible: true })
    .evaluateAll((svgs) =>
      svgs.map(
        (svg) => `${svg.getAttribute("viewBox")} ${svg.querySelector("path")?.getAttribute("d")}`,
      ),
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
    await settled(page);
  });

  test("parcours 9: grand dino endormi centré, titre en Bagel et une phrase", async ({ page }) => {
    const main = page.getByRole("main");
    const heading = main.getByText("Rien aujourd'hui.");
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS("font-family", /Bagel Fat One/);
    await expect(main.getByText("Le créneausaure fait la sieste")).toBeVisible();
    await expect(main.getByRole("listitem")).toHaveCount(0);

    const dino = main.locator(`.dino-place > ${DINOS}`).filter({ visible: true }).last();
    const box = (await dino.boundingBox())!;
    // À la mesure de la hauteur laissée: toute sa place, de 100 à 200 px.
    const place = (await dino.locator("..").boundingBox())!;
    expect(box.width).toBeCloseTo(Math.min(place.height, 0.6 * place.width, 200), 0);
    expect(box.width).toBeGreaterThanOrEqual(100);
    expect(box.height).toBe(box.width);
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
    await page.goto("/", { waitUntil: "domcontentloaded" });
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
    // Dino de l'attente tourné à gauche ou à droite au hasard (D050)
    const waiting = page.locator("[data-loading-dino] svg").filter({ visible: true });
    expect(["none", "-1 1"]).toContain(
      await waiting.evaluate((svg) => svg.ownerDocument.defaultView!.getComputedStyle(svg).scale),
    );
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

test.describe("données périmées", () => {
  // generatedAt de la démonstration: 9 décembre à 00:31; 36 heures plus tard, le 10 à 12:31.
  // Vue jour: sept dinos au plus sur l'écran, donc tous différents.
  async function openAt(page: Page, now: string) {
    await page.clock.setFixedTime(new Date(now));
    await dayView(page);
    await unlock(page);
    await expectDecrypted(page);
  }

  test("parcours 11: bandeau citron sous l'en-tête au-delà de 36 heures", async ({ page }) => {
    await openAt(page, "2026-12-10T12:32:00+01:00");
    const banner = page.getByRole("status");
    await expect(banner).toHaveText("Données du 9 déc. à 00:31: Zeus boude peut-être.");
    await expect(banner).toHaveCSS("background-color", "rgb(255, 210, 63)");
    await expect(banner).toHaveCSS("color", "rgb(23, 19, 26)");
    // Sous l'en-tête et au-dessus de la vue.
    const header = (await page.locator("header").boundingBox())!;
    const box = (await banner.boundingBox())!;
    const main = (await page.getByRole("main").boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(box.y + box.height).toBeLessThanOrEqual(main.y);
    // Dino inquiet de 30 px, décoratif, tiré avant ceux de la vue: aucun d'eux ne le reprend
    // tant que les sept espèces n'ont pas toutes servi.
    const dino = banner.locator(DINOS);
    await expect(dino).toHaveCount(1);
    expect((await dino.boundingBox())!.width).toBe(30);
    const kinds = await kindsOf(page);
    expect(new Set(kinds).size).toBe(Math.min(7, kinds.length));
  });

  test("aucun bandeau à 36 heures pile", async ({ page }) => {
    await openAt(page, "2026-12-10T12:31:00+01:00");
    await expect(page.getByText("Zeus boude")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("texte encre sur citron en thème sombre", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openAt(page, "2026-12-11T10:00:00+01:00");
    const banner = page.getByRole("status");
    await expect(banner).toHaveCSS("background-color", "rgb(255, 210, 63)");
    await expect(banner).toHaveCSS("color", "rgb(23, 19, 26)");
  });
});
