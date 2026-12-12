import { expect, test, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, settled, unlock } from "./unlock.ts";

// Bandes des créneaux libres refaites et masquables depuis le menu Réglages (#70, D045, #126).
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

const settingsButton = (page: Page) => page.getByRole("button", { name: "Réglages" });
const toggle = (page: Page) => page.getByRole("switch", { name: "Créneaux libres" });
const bandLists = (page: Page) => page.getByRole("list", { name: "Créneaux libres communs" });
const views = (page: Page) => page.getByRole("group", { name: "Vue" });

test("la bascule masque les bandes en vue jour et semaine, et le choix est restauré à l'ouverture", async ({
  page,
}) => {
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
  await expect(bandLists(page)).toHaveCount(1);

  await settingsButton(page).click();
  await expect(toggle(page)).toBeChecked();
  // Toute la ligne du libellé est la cible: 44 px de haut.
  const row = page.locator("label").filter({ has: toggle(page) });
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await row.click();
  await expect(toggle(page)).not.toBeChecked();
  await page.keyboard.press("Escape");
  // Masquées, les bandes s'effacent et sortent de l'arbre d'accessibilité.
  await expect(bandLists(page)).toHaveCount(0);
  await expect(page.getByText("12:15 - 13:30", { exact: true })).toBeHidden();

  await views(page).getByRole("button", { name: "Semaine" }).click();
  await settled(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Semaine du 7 au 11 décembre");
  await expect(bandLists(page)).toHaveCount(0);

  // Rouverte, la page garde le choix, en vue semaine comme en vue jour.
  await unlock(page);
  await expectDecrypted(page);
  await expect(bandLists(page)).toHaveCount(0);
  await views(page).getByRole("button", { name: "Jour" }).click();
  await settled(page);
  await expect(bandLists(page)).toHaveCount(0);

  // Au clavier: Tab passe des thèmes à la bascule, Espace la rallume.
  await settingsButton(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Système" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(toggle(page)).toBeFocused();
  await expect(toggle(page)).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Space");
  await expect(toggle(page)).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(bandLists(page)).toHaveCount(1);
  await expect(bandLists(page).getByText("12:15 - 13:30", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("creneausaure.libres"))).toBe("on");
});

test("aux quatre formats, en clair et en sombre, les bandes restent sobres et leurs pastilles lisibles et entières", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const view of ["Jour", "Semaine"]) {
        await views(page).getByRole("button", { name: view }).click();
        await settled(page);
        const where = `${viewport.width}x${viewport.height} ${scheme} ${view}`;
        await expect(bandLists(page).first(), where).toBeVisible();
        const measured = await bandLists(page)
          .locator("li")
          .evaluateAll((bands) => {
            const doc = bands[0]!.ownerDocument;
            const style = (element: (typeof bands)[number]) =>
              doc.defaultView!.getComputedStyle(element);
            const context = doc.createElement("canvas").getContext("2d")!;
            const rgb = (color: string) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return [...context.getImageData(0, 0, 1, 1).data];
            };
            const luminance = (color: number[]) => {
              const [r, g, b] = color.slice(0, 3).map((v) => {
                const c = v / 255;
                return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
              });
              return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
            };
            const ratio = (one: number[], other: number[]) => {
              const [high, dim] = [luminance(one), luminance(other)].sort((a, b) => b - a);
              return (high! + 0.05) / (dim! + 0.05);
            };
            const encre = style(doc.body).color;
            return bands.map((band) => {
              const decor = band.firstElementChild!;
              const pill = band.querySelector("span[aria-hidden='true'].rounded-full");
              const box = band.getBoundingClientRect();
              const pillBox = pill?.getBoundingClientRect();
              return {
                inkBorder: style(decor).borderTopColor === encre,
                contrast: pill
                  ? ratio(rgb(style(pill).color), rgb(style(pill).backgroundColor))
                  : 5,
                pillOpaque: pill ? rgb(style(pill).backgroundColor)[3] === 255 : true,
                clipped: pill ? pill.scrollWidth > pill.clientWidth : false,
                inside: pillBox
                  ? pillBox.left >= box.left &&
                    pillBox.right <= box.right &&
                    pillBox.top >= box.top - 0.5 &&
                    pillBox.bottom <= box.bottom + 0.5
                  : true,
                pillHeight: pillBox?.height ?? 0,
              };
            });
          });
        expect(measured.length, where).toBeGreaterThan(0);
        for (const band of measured) {
          expect(band.inkBorder, where).toBe(false);
          expect(band.contrast, where).toBeGreaterThanOrEqual(4.5);
          expect(band.pillOpaque, where).toBe(true);
          expect(band.clipped, where).toBe(false);
          expect(band.inside, where).toBe(true);
        }
        // Deux hauteurs de pastille au plus, avec et sans dino: aucune n'est écrasée.
        const heights = new Set(measured.filter((b) => b.pillHeight > 0).map((b) => b.pillHeight));
        expect(heights.size, where).toBeLessThanOrEqual(2);
      }
    }
  }
});
