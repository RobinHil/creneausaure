import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, mercredi 9 décembre: semaine du lundi 7 au samedi 12 (le samedi a cours).
const NOW = "2026-12-09T10:00:00+01:00";
const HEADS = ["Lundi 7", "Mardi 8", "Mercredi 9", "Jeudi 10", "Vendredi 11", "Samedi 12"];

// Exigence transverse de M4: quatre formats, clair et sombre, en vues jour et semaine.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function open(page: Page, view: "day" | "week") {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [VIEW_KEY, view]);
  await unlock(page);
  await expect(passwordField(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("button").first()).toBeVisible();
  // Feuille des polices chargée hors du chemin critique (media="print" puis "all"): avant
  // elle, fonts.ready se résout sur la police de repli. Les mesures veulent Bagel Fat One.
  await expect(
    page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]'),
  ).toHaveAttribute("media", "all");
  await page
    .locator("html")
    .evaluate((root) =>
      root.ownerDocument.fonts.load('20px "Bagel Fat One"', "Mercredi 9 décembre"),
    );
  await page.locator("html").evaluate((root) => root.ownerDocument.fonts.ready);
  await expect
    .poll(() =>
      page
        .locator("html")
        .evaluate((root) =>
          root.ownerDocument.fonts.check('20px "Bagel Fat One"', "Mercredi 9 décembre"),
        ),
    )
    .toBe(true);
  // Une trame de plus: le ResizeObserver a relu la place avec la police chargée.
  await page
    .locator("html")
    .evaluate(
      (root) =>
        new Promise((resolve) => root.ownerDocument.defaultView!.requestAnimationFrame(resolve)),
    );
  await settled(page);
}

interface Line {
  text: string;
  /** Largeur du texte rendu et place qui lui revient */
  width: number;
  room: number;
  /** Hauteur de l'élément et d'une ligne */
  height: number;
  line: number;
  /** Taille de la police, en px */
  size: number;
}

/** Texte de `element`, rendu sur une ligne ou non, et place qui lui revient dans `room`. */
async function measure(page: Page, selector: string): Promise<Line[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements.map((element) => {
      const doc = element.ownerDocument;
      const range = doc.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      const style = doc.defaultView!.getComputedStyle(element);
      const room = element.parentElement!;
      const roomStyle = doc.defaultView!.getComputedStyle(room);
      return {
        text: element.textContent ?? "",
        width: text.width,
        room:
          room.getBoundingClientRect().width -
          parseFloat(roomStyle.paddingLeft) -
          parseFloat(roomStyle.paddingRight),
        height: element.getBoundingClientRect().height,
        line: parseFloat(style.lineHeight),
        size: parseFloat(style.fontSize),
      };
    }),
  );
}

const headSelector = "main [aria-hidden='true'] > span.font-titre:first-child";

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      // Les formats sont posés ici: un seul projet suffit.
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.clock.setFixedTime(new Date(NOW));
      });

      test("vue jour: la date est écrite en entier sur une ligne", async ({ page }) => {
        await open(page, "day");
        await expect(title(page)).toHaveText("mercredi 9 décembre");
        const [line] = await measure(page, "h1");
        expect(line.height).toBeLessThanOrEqual(line.line + 1);
        expect(line.width).toBeLessThanOrEqual(line.room);
      });

      test("vue semaine: chaque tête de jour est complète, sur une ligne", async ({ page }) => {
        await open(page, "week");
        const heads = await measure(page, headSelector);
        expect(heads.map((head) => head.text)).toEqual(HEADS);
        for (const head of heads) {
          expect(head.height).toBeLessThanOrEqual(head.line + 1);
          expect(head.width).toBeLessThanOrEqual(head.room);
        }
      });
    });
  }
}

test("panneau ouvert à 64rem, une tête trop étroite rapetisse, ou s'abrège sous 17 px, puis redevient complète", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "format fixé par le test");
  await page.setViewportSize(formats.moyen);
  await page.clock.setFixedTime(new Date(NOW));
  await open(page, "week");

  await page
    .getByRole("button", { name: /^Cyber, Réseaux avancés/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await settled(page);
  const narrow = await measure(page, headSelector);
  // Les noms courts tiennent tels quels, "Jeudi 10" un peu plus petit; les longs, même à
  // 17 px, ne tiennent pas et s'abrègent à leur taille prévue.
  expect(narrow.map((head) => head.text)).toEqual([
    "Lundi 7",
    "Mardi 8",
    "Mer 9",
    "Jeudi 10",
    "Ven 11",
    "Sam 12",
  ]);
  for (const head of narrow) {
    expect(head.width).toBeLessThanOrEqual(head.room);
    expect(head.size).toBeGreaterThanOrEqual(17);
    // Réduite, la tête garde l'interligne de sa taille prévue: rien ne bouge en hauteur.
    expect(head.line).toBe(20);
    expect(head.height).toBe(20);
    if (head.text.length <= 6) expect(head.size).toBe(20);
  }
  expect(narrow[3].size).toBeLessThan(20);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await settled(page);
  const wide = await measure(page, headSelector);
  expect(wide.map((head) => head.text)).toEqual(HEADS);
  for (const head of wide) expect(head.size).toBe(20);
});

test("à 320 px, la date tient en entier un peu plus petite et retrouve sa taille sans saut", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "format fixé par le test");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.clock.setFixedTime(new Date(NOW));
  await open(page, "day");
  // À 20 px, "Mercredi 9 décembre" dépasse de 8 px la place entre les flèches.
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  const [small] = await measure(page, "h1");
  expect(small.size).toBeGreaterThanOrEqual(17);
  expect(small.size).toBeLessThan(20);
  expect(small.width).toBeLessThanOrEqual(small.room);
  expect(small.height).toBeLessThanOrEqual(small.line + 1);

  const arrow = page.getByRole("button", { name: "Jour précédent" });
  const offset = async () => (await title(page).boundingBox())!.y - (await arrow.boundingBox())!.y;
  const before = { offset: await offset(), height: (await title(page).boundingBox())!.height };
  // À 390 px, le sélecteur des semaines remonte à côté de celui de la vue: seule la ligne
  // de la date compte ici.
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(title(page)).toHaveCSS("font-size", "20px");
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  // Même ligne, même interligne, à la même place entre les flèches: rien ne saute en hauteur.
  expect(await offset()).toBe(before.offset);
  expect((await title(page).boundingBox())!.height).toBe(before.height);
});
