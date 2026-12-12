import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { settled, unlock } from "./unlock.ts";

// Feuille de détail mobile à crans (#78, D032). Démonstration du mercredi 9 décembre:
// Partiel Cryptographie (cyber, examen, Amphi 4, Ada Lovelace, description).
const EXAM_NAME = "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4";
const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
/** Haut de la feuille au plein cran: 16 px de voile restent à toucher. */
const FULL_TOP = 16;

const panel = (page: Page) => page.getByRole("dialog");
const sheet = (page: Page) => panel(page).locator("> div");
const handle = (page: Page) => panel(page).getByRole("button", { name: /le détail$/ });

test.skip(({ hasTouch }) => !hasTouch, "feuille tactile sous 64rem");

async function open(page: Page, viewport = PORTRAIT) {
  await page.setViewportSize(viewport);
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00+01:00"));
  await unlock(page);
  const card = page.getByRole("button", { name: EXAM_NAME, exact: true });
  await card.tap();
  await expect(panel(page)).toBeVisible();
  await settled(page);
  return card;
}

/** Haut visible de la feuille, transformations comprises. */
const top = async (page: Page) => (await sheet(page).boundingBox())!.y;

/** Doigt posé, déplacé puis levé par le protocole de Chromium: vrais événements tactiles. */
class Finger {
  private cdp: CDPSession;
  private page: Page;
  private x: number;
  private y: number;

  private constructor(cdp: CDPSession, page: Page, x: number, y: number) {
    this.cdp = cdp;
    this.page = page;
    this.x = x;
    this.y = y;
  }

  static async down(page: Page, x: number, y: number) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    return new Finger(cdp, page, x, y);
  }

  /** Glisse de `dy` px en `steps` pas d'une image (16 ms) chacun. */
  async move(dy: number, steps = 12) {
    const from = this.y;
    for (let i = 1; i <= steps; i++) {
      this.y = from + (dy * i) / steps;
      await this.cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: this.x, y: this.y }],
      });
      await this.page.waitForTimeout(16);
    }
  }

  /** Geste rapide: un seul pas de `dy` et le doigt se lève aussitôt. */
  async flick(dy: number) {
    this.y += dy;
    const touch = (type: "touchMove" | "touchEnd", touchPoints: { x: number; y: number }[]) =>
      this.cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    // Envoyés d'un coup: la latence du protocole ne ralentit pas la fin du geste.
    await Promise.all([touch("touchMove", [{ x: this.x, y: this.y }]), touch("touchEnd", [])]);
    await this.cdp.detach();
  }

  /**
   * Geste rapide de `dy`, puis le doigt se repose aussitôt en (x, y): les trois événements
   * partent d'un coup, avant tout délai de la page.
   */
  async flickAndCatch(dy: number, x: number, y: number) {
    const touch = (
      type: "touchMove" | "touchEnd" | "touchStart",
      touchPoints: { x: number; y: number }[],
    ) => this.cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await Promise.all([
      touch("touchMove", [{ x: this.x, y: this.y + dy }]),
      touch("touchEnd", []),
      touch("touchStart", [{ x, y }]),
    ]);
    this.x = x;
    this.y = y;
  }

  /** Pose un second doigt, comme pour un zoom. */
  async pinch(x: number, y: number) {
    await this.cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: this.x, y: this.y },
        { x, y },
      ],
    });
  }

  async up() {
    await this.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await this.cdp.detach();
  }
}

/** Glissement depuis la poignée; lent: le doigt s'arrête avant de se lever. */
async function swipe(page: Page, dy: number, { fast = false, from = handle(page) } = {}) {
  const box = (await from.boundingBox())!;
  const finger = await Finger.down(page, box.x + box.width / 2, box.y + box.height / 2);
  if (fast) {
    await page.waitForTimeout(16);
    await finger.flick(dy);
  } else {
    await finger.move(dy);
    await page.waitForTimeout(150);
    await finger.up();
  }
  await settled(page);
}

/** Vrai si l'élément est entièrement dans la fenêtre. */
async function inViewport(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  const { height } = page.viewportSize()!;
  return box.y >= 0 && box.y + box.height <= height;
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`portrait, thème ${colorScheme}: la feuille s'ouvre au cran moyen sur le résumé`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    const dialog = panel(page);
    await expect(handle(page)).toHaveAccessibleName("Déplier le détail");
    for (const text of [
      "Cyber",
      "Partiel Cryptographie",
      "Mercredi 9 décembre, 10:15 - 12:15 (2 h)",
    ]) {
      expect(await inViewport(page, dialog.getByText(text, { exact: true }))).toBe(true);
    }
    expect(await inViewport(page, dialog.getByText("Amphi 4", { exact: true }))).toBe(true);
    // La suite du détail attend sous le bord de l'écran, sans dépasser d'un pixel.
    const teacher = (await dialog.getByText("Ada Lovelace", { exact: true }).boundingBox())!;
    expect(teacher.y).toBeGreaterThanOrEqual(PORTRAIT.height);
    const room = (await dialog.getByText("Amphi 4", { exact: true }).boundingBox())!;
    expect(PORTRAIT.height - (room.y + room.height)).toBeGreaterThanOrEqual(23);
    const box = (await sheet(page).boundingBox())!;
    expect([box.x, box.width]).toEqual([0, PORTRAIT.width]);
    expect(box.y).toBeGreaterThan(PORTRAIT.height / 3);
    await page.screenshot({ path: `test-results/sheet-medium-${colorScheme}.png` });
  });
}

test("glissée vers le haut, la feuille suit le doigt puis se cale en plein écran", async ({
  page,
}) => {
  await open(page);
  const before = await top(page);
  const box = (await handle(page).boundingBox())!;
  const finger = await Finger.down(page, box.x + box.width / 2, box.y + box.height / 2);
  await finger.move(-120);
  // Pendant le geste, la feuille est sous le doigt, sans transition.
  expect(await top(page)).toBeCloseTo(before - 120, 0);
  await expect(sheet(page)).toHaveCSS("transition-duration", "0s");
  await finger.move(-180);
  await page.waitForTimeout(150);
  await finger.up();
  await settled(page);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await expect(handle(page)).toHaveAccessibleName("Réduire le détail");
  const dialog = panel(page);
  await expect(dialog.getByText("Ada Lovelace", { exact: true })).toBeInViewport();
  await expect(dialog.getByText("Partiel sur table, calculatrice interdite.")).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Fermer", exact: true }).last()).toBeInViewport();
  await page.screenshot({ path: "test-results/sheet-full.png" });
});

test("en plein écran, le contenu défile dans la feuille, qui ne bouge pas", async ({ page }) => {
  // Trop bas pour un cran moyen: la feuille s'ouvre en plein écran.
  await open(page, { width: 390, height: 400 });
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  const scroller = sheet(page).locator("> div").last();
  expect(await scroller.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  // Vers le haut depuis le contenu: il défile, la feuille reste.
  await swipe(page, -150, { from: panel(page).getByRole("heading") });
  expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  // Vers le bas tant que le contenu n'est pas en haut: il remonte, la feuille reste.
  await swipe(page, 60, { from: panel(page).getByText("Ada Lovelace", { exact: true }) });
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
});

test("glissée vers le bas, la feuille revient au cran moyen, puis se ferme", async ({ page }) => {
  const card = await open(page);
  const medium = await top(page);
  await swipe(page, -400);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  // Contenu en haut: un glissement vers le bas depuis le contenu ramène la feuille.
  await swipe(page, 350, { from: panel(page).getByRole("heading") });
  expect(await top(page)).toBeCloseTo(medium, 0);
  await expect(handle(page)).toHaveAccessibleName("Déplier le détail");
  await swipe(page, 200);
  await expect(panel(page)).toBeHidden();
  await expect(card).toBeFocused();
});

test("un geste rapide franchit un cran, le même geste lent revient en place", async ({ page }) => {
  await open(page);
  const medium = await top(page);
  await swipe(page, -100);
  expect(await top(page)).toBeCloseTo(medium, 0);
  await swipe(page, -100, { fast: true });
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await swipe(page, 100);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await swipe(page, 100, { fast: true });
  expect(await top(page)).toBeCloseTo(medium, 0);
  await swipe(page, 100);
  expect(await top(page)).toBeCloseTo(medium, 0);
  await swipe(page, 100, { fast: true });
  await expect(panel(page)).toBeHidden();
});

test("un changement de cran n'anime que transform, en 200 ms ease-out, sans image perdue", async ({
  page,
}) => {
  await open(page);
  // Relève les transitions et l'écart entre images pendant le calage.
  const frames = await page.evaluate(async () => {
    const win = globalThis as unknown as {
      requestAnimationFrame: (cb: (t: number) => void) => void;
      document: {
        getAnimations: () => { transitionProperty?: string; effect: { getTiming: () => object } }[];
        querySelector: (s: string) => { click: () => void };
      };
    };
    const seen = new Set<string>();
    const gaps: number[] = [];
    win.document.querySelector('dialog button[aria-label="Déplier le détail"]').click();
    let last = 0;
    await new Promise<void>((done) => {
      const tick = (t: number) => {
        if (last) gaps.push(t - last);
        last = t;
        for (const a of win.document.getAnimations()) {
          const { duration, easing } = a.effect.getTiming() as { duration: number; easing: string };
          seen.add(`${a.transitionProperty} ${duration} ${easing}`);
        }
        if (gaps.length < 20) win.requestAnimationFrame(tick);
        else done();
      };
      win.requestAnimationFrame(tick);
    });
    return { seen: [...seen], longest: Math.max(...gaps) };
  });
  expect(frames.seen).toEqual(["transform 200 cubic-bezier(0, 0, 0.2, 1)"]);
  expect(frames.longest).toBeLessThan(25);
});

test("au clavier, la poignée déplie et réduit; Tab vers la suite du détail la déplie", async ({
  page,
}) => {
  await open(page);
  const medium = await top(page);
  await handle(page).focus();
  await page.keyboard.press("Enter");
  await settled(page);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await expect(handle(page)).toHaveAccessibleName("Réduire le détail");
  await page.keyboard.press("Enter");
  await settled(page);
  expect(await top(page)).toBeCloseTo(medium, 0);
  // Fermer (le dernier bouton) attend sous le bord: y aller au clavier déplie la feuille.
  await page.keyboard.press("Shift+Tab");
  await expect(
    panel(page).getByRole("button", { name: "Fermer", exact: true }).last(),
  ).toBeFocused();
  await settled(page);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeHidden();
});

test("Échap, le bouton fermer rond et un tap sur le voile ferment aussi en plein écran", async ({
  page,
}) => {
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => panel(page).getByRole("button", { name: "Fermer" }).first().tap(),
    // Hors de la cible de la poignée, qui déborde de quelques pixels au milieu.
    () => page.touchscreen.tap(20, FULL_TOP / 2),
  ]) {
    const card = await open(page);
    await handle(page).tap();
    await settled(page);
    expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
    await close();
    await expect(panel(page)).toBeHidden();
    await expect(card).toBeFocused();
  }
});

test("rattrapée pendant qu'elle se ferme, la feuille suit le doigt et reste ouverte", async ({
  page,
}) => {
  await open(page);
  const medium = await top(page);
  const box = (await handle(page).boundingBox())!;
  const finger = await Finger.down(page, box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(16);
  // Lancée vers le bas, la feuille part se fermer; le doigt la rattrape aussitôt, plus bas.
  await finger.flickAndCatch(100, PORTRAIT.width / 2, medium + 160);
  // Il la remonte au cran moyen et la tient plus longtemps que le calage et son délai de repli.
  await finger.move(-160);
  await page.waitForTimeout(400);
  await expect(panel(page)).toBeVisible();
  await finger.up();
  await settled(page);
  await expect(panel(page)).toBeVisible();
  expect(await top(page)).toBeCloseTo(medium, 0);
});

test("un second doigt pendant le geste rend la feuille à son cran", async ({ page }) => {
  await open(page);
  const medium = await top(page);
  const box = (await handle(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const finger = await Finger.down(page, x, y);
  await finger.move(-100);
  expect(await top(page)).toBeLessThan(medium - 50);
  await finger.pinch(x + 80, y - 40);
  await settled(page);
  expect(await top(page)).toBeCloseTo(medium, 0);
  await finger.up();
  await expect(panel(page)).toBeVisible();
});

test("avec prefers-reduced-motion, le changement de cran est instantané", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await handle(page).tap();
  // Aucune transition en cours: la feuille est déjà en haut.
  expect(
    await page.locator("html").evaluate((root) => root.getAnimations({ subtree: true })),
  ).toEqual([]);
  expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
  await swipe(page, 350, { from: panel(page).getByRole("heading") });
  expect(await top(page)).toBeGreaterThan(FULL_TOP + 100);
  await swipe(page, 300);
  await expect(panel(page)).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`paysage, thème ${colorScheme}: la feuille s'ouvre en plein écran, défile et se ferme au doigt`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const card = await open(page, LANDSCAPE);
    expect(await top(page)).toBeCloseTo(FULL_TOP, 0);
    // Un seul cran ouvert: la poignée n'est qu'un repère visuel.
    await expect(handle(page)).toHaveCount(0);
    const box = (await sheet(page).boundingBox())!;
    expect([box.x, box.width]).toEqual([0, LANDSCAPE.width]);
    expect(box.y + box.height).toBeCloseTo(LANDSCAPE.height, 0);
    await page.screenshot({ path: `test-results/sheet-landscape-${colorScheme}.png` });
    const close = panel(page).getByRole("button", { name: "Fermer", exact: true }).last();
    await close.scrollIntoViewIfNeeded();
    await expect(close).toBeInViewport();
    await panel(page).evaluate((el) => el.querySelector("div > div:last-child")!.scrollTo(0, 0));
    await swipe(page, 250, { from: panel(page).getByRole("heading") });
    await expect(panel(page)).toBeHidden();
    await expect(card).toBeFocused();
  });
}
