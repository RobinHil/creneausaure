import { expect, test, type Page } from "@playwright/test";
import { unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Partiel Cryptographie (cyber, 10:15-12:15,
// Amphi 4, Ada Lovelace) est un examen avec une description.
const EXAM_NAME = "Examen, Cyber, Partiel Cryptographie, 10:15 à 12:15, salle Amphi 4";
const card = (page: Page, name = EXAM_NAME) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.getByRole("dialog");
const isNarrow = (page: Page) => page.viewportSize()!.width < 1024;

async function openAt(page: Page, now = "2026-12-09T09:00:00+01:00") {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
  await expect(card(page)).toBeVisible();
}

test("chaque carte annonce sa classe, sa matière, ses horaires et sa salle", async ({ page }) => {
  await openAt(page);
  await expect(card(page, "Cyber, Réseaux avancés, 08:00 à 10:00, salle KB-604")).toBeVisible();
});

test("parcours 8: un clic sur une carte ouvre son détail complet", async ({ page }) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName("Partiel Cryptographie");
  await expect(dialog.getByRole("heading", { name: "Partiel Cryptographie" })).toHaveCSS(
    "font-size",
    "28px",
  );
  await expect(dialog.getByText("Cyber", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Examen", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Mercredi 9 décembre, 10:15 - 12:15")).toBeVisible();
  await expect(dialog.getByText("Amphi 4", { exact: true })).toHaveCSS(
    "font-family",
    /^"Space Mono"/,
  );
  await expect(dialog.getByText("Ada Lovelace", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Partiel sur table, calculatrice interdite.")).toBeVisible();
});

test("parcours 8: Entrée sur une carte ouvre le détail, Échap le ferme et rend le focus", async ({
  page,
}) => {
  await openAt(page);
  const title = page.getByRole("heading", { level: 1 });
  const shown = await title.textContent();
  await card(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText("Partiel Cryptographie");
  // Les flèches ne changent ni le jour ni la semaine derrière le panneau.
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText(shown!);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(card(page)).toBeFocused();
});

test("parcours 8: un tap sur une carte ouvre le détail", async ({ page }) => {
  test.skip(!isNarrow(page), "tactile sur mobile seulement");
  await openAt(page);
  await card(page).tap();
  await expect(panel(page)).toBeVisible();
});

for (const [how, close] of [
  [
    "le bouton fermer rond",
    (page: Page) => panel(page).getByRole("button", { name: "Fermer" }).first().click(),
  ],
  [
    "le bouton Fermer",
    (page: Page) => panel(page).getByRole("button", { name: "Fermer" }).last().click(),
  ],
  [
    "un clic hors du panneau",
    (page: Page) => (isNarrow(page) ? page.touchscreen.tap(5, 5) : page.mouse.click(5, 5)),
  ],
] as const) {
  test(`parcours 8: ${how} ferme le panneau et rend le focus à la carte`, async ({ page }) => {
    await openAt(page);
    await card(page).click();
    await expect(panel(page)).toBeVisible();
    await close(page);
    await expect(panel(page)).toBeHidden();
    await expect(card(page)).toBeFocused();
  });
}

test("Tab garde le focus dans le panneau", async ({ page }) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  const inside = () => dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement));
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await inside()).toBe(true);
  }
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await inside()).toBe(true);
  }
});

test("le panneau est une feuille du bas sous 64rem et un panneau latéral au-delà", async ({
  page,
}) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  const sheet = dialog.locator("> div");
  const backdrop = await dialog.evaluate(
    (el) => el.ownerDocument.defaultView!.getComputedStyle(el, "::backdrop").backgroundColor,
  );
  if (isNarrow(page)) {
    expect(box.x).toBe(0);
    expect(box.width).toBe(viewport.width);
    expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
    await expect(sheet).toHaveCSS("border-top-left-radius", "18px");
    // Poignée de 44 x 5 px en haut de la feuille
    const handle = (await sheet.locator('[aria-hidden="true"]').first().boundingBox())!;
    expect([handle.width, handle.height]).toEqual([44, 5]);
    expect(backdrop).toBe("rgba(23, 19, 26, 0.45)");
  } else {
    expect(box.width).toBe(360);
    expect(box.x + box.width).toBeLessThan(viewport.width);
    await expect(sheet).toHaveCSS("box-shadow", /(^|, )rgb\(23, 19, 26\) 3px 3px 0px 0px$/);
    expect(backdrop).toBe("rgba(0, 0, 0, 0)");
  }
});
