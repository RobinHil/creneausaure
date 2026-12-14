import { expect, test, type Page } from "@playwright/test";
import { settled, unlock } from "./unlock.ts";

// Feuille de détail et barre d'adresse en bas (#137, D051). Brave Android n'est pas lançable en
// CI: la barre qui recouvre le bas de la page est émulée par un viewport visuel réduit, dont
// `visualViewport.height` est ce que Brave rapporte quand la barre masque la mise en page.
// L'inset de sécurité (`env(safe-area-inset-bottom)`) ne s'émule pas dans Chromium: il reste
// ajouté au bas du contenu, ce que la mesure à 16 px compte déjà au minimum.
const EXAM_NAME = "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4";
const BAR = 56;
/** Marge minimale entre le bouton Fermer et le bas visible. */
const MARGIN = 16;

const panel = (page: Page) => page.getByRole("dialog");
const sheet = (page: Page) => panel(page).locator("> div");
const handle = (page: Page) => panel(page).getByRole("button", { name: /le détail$/ });
const closeRound = (page: Page) =>
  panel(page).getByRole("button", { name: "Fermer", exact: true }).first();
const closeWide = (page: Page) =>
  panel(page).getByRole("button", { name: "Fermer", exact: true }).last();

test.skip(({ hasTouch }) => !hasTouch, "feuille tactile sous 64rem");

/** Viewport visuel émulé: `bar` px du bas de la page recouverts. */
const emulateBar = (page: Page, bar: number) => page.evaluate(`window.__setBar(${bar})`);

/** Remplace `visualViewport` par un faux, dont `__setBar` règle la barre et émet `resize`. */
const FAKE_VISUAL_VIEWPORT = `(() => {
  const state = { bar: 0 };
  const fake = new EventTarget();
  Object.defineProperties(fake, {
    height: { get: () => window.innerHeight - state.bar },
    width: { get: () => window.innerWidth },
    offsetTop: { value: 0 },
    offsetLeft: { value: 0 },
    pageTop: { value: 0 },
    pageLeft: { value: 0 },
    scale: { value: 1 },
  });
  Object.defineProperty(window, "visualViewport", { value: fake, configurable: true });
  window.__setBar = (px) => {
    state.bar = px;
    fake.dispatchEvent(new Event("resize"));
  };
})()`;

async function open(page: Page, viewport: { width: number; height: number }, bar = BAR) {
  await page.addInitScript(FAKE_VISUAL_VIEWPORT);
  await page.setViewportSize(viewport);
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00+01:00"));
  await unlock(page);
  await emulateBar(page, bar);
  await page.getByRole("button", { name: EXAM_NAME, exact: true }).tap();
  await expect(panel(page)).toBeVisible();
  await settled(page);
}

const FORMATS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "320x568", width: 320, height: 568 },
  { name: "844x390", width: 844, height: 390 },
];

for (const colorScheme of ["light", "dark"] as const) {
  for (const format of FORMATS) {
    test(`${format.name}, thème ${colorScheme}: Fermer reste entier au-dessus de la barre`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, format);
      const visibleBottom = format.height - BAR;
      const box = async (locator: ReturnType<typeof closeRound>) => (await locator.boundingBox())!;

      // Rien ne déborde de l'écran visible: la base de la feuille est le bas visible.
      const base = await sheet(page).boundingBox();
      expect(base!.y + base!.height + 0.5).toBeGreaterThanOrEqual(visibleBottom);
      expect(await page.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`)).toBe(
        true,
      );

      // Cran de départ (moyen en portrait, plein en paysage): le bouton rond est visible.
      const round = await box(closeRound(page));
      expect(round.y).toBeGreaterThanOrEqual(0);
      expect(round.y + round.height).toBeLessThanOrEqual(visibleBottom - MARGIN + 0.5);

      // Plein cran: le bouton plein, une fois le contenu défilé au bout, à 16 px au moins du bas.
      if (await handle(page).isVisible()) {
        await handle(page).tap();
        await settled(page);
      }
      await panel(page).evaluate((dialog) => {
        const view = dialog.ownerDocument.defaultView!;
        for (const el of dialog.querySelectorAll("div")) {
          if (el.scrollHeight > el.clientHeight && view.getComputedStyle(el).overflowY === "auto") {
            el.scrollTop = el.scrollHeight;
          }
        }
      });
      await expect(closeWide(page)).toBeVisible();
      const wide = await box(closeWide(page));
      expect(wide.y + wide.height).toBeLessThanOrEqual(visibleBottom - MARGIN + 0.5);
      expect(wide.y).toBeGreaterThanOrEqual(0);
      expect(wide.x).toBeGreaterThanOrEqual(0);
      expect(wide.x + wide.width).toBeLessThanOrEqual(format.width);
      await page.screenshot({
        path: `test-results/sheet-bar-${format.name}-${colorScheme}.png`,
      });

      // Cliquable: le tap atteint bien le bouton et ferme la feuille.
      await closeWide(page).tap();
      await expect(panel(page)).toBeHidden();
    });
  }
}

test("le bouton Fermer rond se tape à chaque cran, barre comprise", async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  await closeRound(page).tap();
  await expect(panel(page)).toBeHidden();
});

test("la barre qui se replie puis revient: la feuille suit sans saut ni animation", async ({
  page,
}) => {
  await open(page, { width: 390, height: 844 });
  const dialogBottom = async () => (await panel(page).boundingBox())!;
  // Distance du résumé au bas visible, au cran moyen: elle ne change pas.
  const summaryGap = async (bar: number) => {
    const rest = await page.getByText("Ada Lovelace").first().boundingBox();
    return 844 - bar - rest!.y;
  };
  const before = await summaryGap(BAR);
  const sheetBefore = (await sheet(page).boundingBox())!;

  // Pendant le suivi, ni transition de la feuille ni mise en page parasite.
  await emulateBar(page, 0);
  const style = await sheet(page).evaluate((el) => ({
    transition: el.style.transition,
    animations: el.getAnimations().length,
  }));
  expect(style.transition).toBe("none");
  expect(style.animations).toBe(0);
  const sheetAfter = (await sheet(page).boundingBox())!;
  // Le haut de la feuille, au cran moyen, descend avec le bas visible.
  expect(sheetAfter.y - sheetBefore.y).toBeCloseTo(BAR, 0);
  expect(await summaryGap(0)).toBeCloseTo(before, 0);
  expect((await dialogBottom()).y + (await dialogBottom()).height).toBeCloseTo(844, 0);

  await emulateBar(page, BAR);
  expect(await summaryGap(BAR)).toBeCloseTo(before, 0);
  await settled(page);
  await closeRound(page).tap();
  await expect(panel(page)).toBeHidden();
});

test("la feuille dépliée sous une barre plus haute garde le bouton Fermer et son dino sans débord", async ({
  page,
}) => {
  await open(page, { width: 390, height: 844 }, 160);
  await handle(page).tap();
  await settled(page);
  const visibleBottom = 844 - 160;
  const wide = (await closeWide(page).boundingBox())!;
  expect(wide.y + wide.height).toBeLessThanOrEqual(visibleBottom - MARGIN + 0.5);
  // Un dino ne passe jamais sous le bouton Fermer ni hors de l'écran visible.
  const dino = panel(page).locator(".dino-place");
  if (await dino.count()) {
    const place = await dino.first().boundingBox();
    if (place && place.height > 0) {
      expect(place.y).toBeGreaterThanOrEqual(wide.y + wide.height - 0.5);
      expect(place.y + place.height).toBeLessThanOrEqual(visibleBottom + 0.5);
    }
  }
});

test("pendant que la barre bouge, le haut de la feuille ne passe par aucune position intermédiaire", async ({
  page,
}) => {
  await open(page, { width: 390, height: 844 });
  // Haut de la feuille relevé après chaque peinture (tâche qui suit l'image), pas dans l'image.
  await page.evaluate(`(() => {
    const sheet = document.querySelector("dialog > div");
    window.__tops = [];
    const sample = () => {
      window.__tops.push(Math.round(sheet.getBoundingClientRect().top * 10) / 10);
      if (window.__tops.length < 20) requestAnimationFrame(() => setTimeout(sample));
    };
    window.__tops.push(Math.round(sheet.getBoundingClientRect().top * 10) / 10);
    window.__setBar(0);
    requestAnimationFrame(() => setTimeout(sample));
  })()`);
  await expect.poll(() => page.evaluate(`window.__tops.length`)).toBe(20);
  const tops = await page.evaluate<number[]>(`window.__tops`);
  // Départ puis arrivée, 56 px plus bas: aucune autre valeur entre les deux.
  expect(new Set(tops).size).toBeLessThanOrEqual(2);
  expect(Math.max(...tops) - Math.min(...tops)).toBeCloseTo(BAR, 0);
});
