import { expect, test, type Page } from "@playwright/test";
import { dayView, passwordField, unlock } from "./unlock.ts";

// Démonstration: fenêtre du lundi 30 novembre au dimanche 20 décembre 2026.
const previous = (page: Page) => page.getByRole("button", { name: "Jour précédent" });
const next = (page: Page) => page.getByRole("button", { name: "Jour suivant" });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const weeks = (page: Page) => page.getByRole("group", { name: "Semaine" }).getByRole("button");

async function openAt(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
  // Le titre de l'écran de mot de passe est aussi un h1: attendre la page déchiffrée
  await expect(passwordField(page)).toHaveCount(0);
  await expect(title(page)).toBeVisible();
}

test("parcours 5: les boutons passent du mardi au mercredi puis reviennent", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-08T10:00:00+01:00");
  await expect(title(page)).toHaveText("mardi 8 décembre");
  await next(page).click();
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  await expect(page.getByText("Génie logiciel")).toBeVisible();
  await previous(page).click();
  await expect(title(page)).toHaveText("mardi 8 décembre");
});

test("parcours 5: les flèches sont rondes, font 44 px et se désactivent aux bornes", async ({
  page,
}) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:00:00+01:00");
  for (const button of [previous(page), next(page)]) {
    const box = await button.boundingBox();
    expect(box!.width).toBe(44);
    expect(box!.height).toBe(44);
    // Rond: un rayon d'au moins la moitié du côté
    const radius = await button.evaluate(
      (el) => el.ownerDocument.defaultView!.getComputedStyle(el).borderRadius,
    );
    expect(parseFloat(radius)).toBeGreaterThanOrEqual(22);
    await expect(button).toBeEnabled();
  }

  for (let i = 0; i < 9; i++) await previous(page).click();
  await expect(title(page)).toHaveText("lundi 30 novembre");
  await expect(previous(page)).toBeDisabled();
  await expect(previous(page)).toHaveCSS("opacity", "0.4");
  await expect(next(page)).toBeEnabled();

  for (let i = 0; i < 20; i++) await next(page).click();
  await expect(title(page)).toHaveText("dimanche 20 décembre");
  await expect(next(page)).toBeDisabled();
  await expect(next(page)).toHaveCSS("opacity", "0.4");
  await expect(previous(page)).toBeEnabled();
});

test("à la borne, le focus passe de la flèche désactivée à l'autre flèche", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:00:00+01:00");
  await next(page).focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("samedi 19 décembre");
  await expect(next(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("dimanche 20 décembre");
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeFocused();

  // Et inversement, en atteignant le premier jour par les flèches du clavier
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("lundi 30 novembre");
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeFocused();
});

test("les flèches du clavier changent de jour", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:00:00+01:00");
  await page.keyboard.press("ArrowRight");
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("mardi 8 décembre");

  // Le focus sur une flèche n'empêche pas le clavier, ni sa désactivation à la borne.
  await next(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowRight");
  await expect(title(page)).toHaveText("dimanche 20 décembre");
  await expect(next(page)).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("samedi 19 décembre");
});

for (const [day, now] of [
  ["samedi", "2026-12-12T09:00:00+01:00"],
  ["dimanche", "2026-12-13T18:00:00+01:00"],
]) {
  test(`parcours 9: un ${day}, la vue jour s'ouvre sur le lundi suivant`, async ({ page }) => {
    await dayView(page);
    await openAt(page, now);
    await expect(title(page)).toHaveText("lundi 14 décembre");
    await expect(
      page.getByRole("region", { name: "Cyber" }).getByRole("listitem").first(),
    ).toBeVisible();
  });
}

test("parcours 9: un jour sans cours l'indique", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-13T18:00:00+01:00");
  await previous(page).click();
  await expect(title(page)).toHaveText("dimanche 13 décembre");
  await expect(page.getByText("Rien aujourd'hui.")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("parcours 6: le sélecteur de semaine garde le jour de la semaine", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-10T10:00:00+01:00");
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  await expect(weeks(page).nth(1)).toHaveAttribute("aria-pressed", "true");

  await weeks(page).nth(2).click();
  await expect(title(page)).toHaveText("jeudi 17 décembre");
  const active = weeks(page).nth(2);
  await expect(active).toHaveAttribute("aria-pressed", "true");
  await expect(weeks(page).nth(1)).toHaveAttribute("aria-pressed", "false");
  // Plein encre, texte crème: le fondu posé sur le segment (D040) a fini d'apparaître.
  const fill = (button: typeof active) =>
    button.evaluate((el) => {
      const style = el.ownerDocument.defaultView!.getComputedStyle(el, "::after");
      return [style.backgroundColor, style.color, style.opacity, style.content];
    });
  await expect
    .poll(() => fill(active))
    .toEqual(["rgb(23, 19, 26)", "rgb(255, 246, 229)", "1", expect.stringContaining('/ ""')]);
  await expect.poll(async () => (await fill(weeks(page).nth(1)))[2]).toBe("0");
  const box = await active.boundingBox();
  expect(box!.height).toBe(40);

  await weeks(page).nth(0).click();
  await expect(title(page)).toHaveText("jeudi 3 décembre");
  await expect(weeks(page).nth(0)).toHaveAttribute("aria-pressed", "true");
});

test("le sélecteur suit la navigation jour par jour", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-13T18:00:00+01:00");
  // Un dimanche, la vue s'ouvre sur le lundi suivant: semaine suivante.
  await expect(weeks(page).nth(2)).toHaveAttribute("aria-pressed", "true");
  await previous(page).click();
  await expect(title(page)).toHaveText("dimanche 13 décembre");
  await expect(weeks(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(weeks(page).nth(2)).toHaveAttribute("aria-pressed", "false");
  for (let i = 0; i < 7; i++) await previous(page).click();
  await expect(title(page)).toHaveText("dimanche 6 décembre");
  await expect(weeks(page).nth(0)).toHaveAttribute("aria-pressed", "true");
  await next(page).click();
  await expect(weeks(page).nth(1)).toHaveAttribute("aria-pressed", "true");
});

test("les libellés du sélecteur suivent la largeur", async ({ page }) => {
  await openAt(page, "2026-12-09T10:00:00+01:00");
  const short = ["Préc.", "Cette sem.", "Suiv."];
  const long = ["Précédente", "Cette semaine", "Suivante"];
  // Libellés longs à partir de 85rem seulement (docs/DESIGN.md, en-tête).
  const wide = (page.viewportSize()?.width ?? 0) >= 1360;
  const [shown, hidden] = wide ? [long, short] : [short, long];
  for (const [i, label] of shown.entries()) {
    const button = weeks(page).nth(i);
    await expect(button).toHaveAccessibleName(label);
    await expect(button.getByText(label, { exact: true })).toBeVisible();
    await expect(button.getByText(hidden[i], { exact: true })).toBeHidden();
  }
});

test("le sélecteur se parcourt au clavier", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:00:00+01:00");
  // Le sélecteur de semaine suit celui de la vue dans l'ordre du clavier.
  await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Semaine" }).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    await expect(weeks(page).nth(i)).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("mercredi 16 décembre");
  await expect(weeks(page).nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await expect(title(page)).toHaveText("mercredi 2 décembre");
  await expect(weeks(page).nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(weeks(page).nth(0)).toBeFocused();
});

/** Fait glisser un doigt de `from` à `to` (coordonnées de la fenêtre) par le pipeline tactile de Chromium. */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 10;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= steps; i++) {
    const point = {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/** Glissement horizontal de 200 px au milieu de la grille: vers la gauche ou vers la droite. */
async function swipeDay(page: Page, direction: "left" | "right") {
  const box = (await page.getByRole("main").boundingBox())!;
  const y = box.y + 200;
  const [left, right] = [box.x + box.width / 2 - 100, box.x + box.width / 2 + 100];
  const [x0, x1] = direction === "left" ? [right, left] : [left, right];
  await swipe(page, { x: x0, y }, { x: x1, y });
}

test.describe("glissement tactile", () => {
  test.skip(({ hasTouch }) => !hasTouch, "glissement: écran tactile seulement");

  test("parcours 5: glisser vers la gauche ou la droite change de jour", async ({ page }) => {
    await openAt(page, "2026-12-09T10:00:00+01:00");
    await expect(title(page)).toHaveText("mercredi 9 décembre");
    await swipeDay(page, "left");
    await expect(title(page)).toHaveText("jeudi 10 décembre");
    await swipeDay(page, "right");
    await swipeDay(page, "right");
    await expect(title(page)).toHaveText("mardi 8 décembre");
  });

  test("un geste surtout vertical fait défiler sans changer de jour", async ({ page }) => {
    // En portrait la journée tient sans défiler: en paysage, l'axe dépasse l'écran (D034).
    await page.setViewportSize({ width: 844, height: 390 });
    await openAt(page, "2026-12-09T10:00:00+01:00");
    const main = page.getByRole("main");
    const box = (await main.boundingBox())!;
    const x = box.x + box.width / 2;
    await swipe(page, { x, y: 360 }, { x: x - 80, y: 60 });
    const scrollY = () => main.evaluate((el) => el.ownerDocument.defaultView!.scrollY);
    await expect.poll(scrollY).toBeGreaterThan(0);
    await expect(title(page)).toHaveText("mercredi 9 décembre");
  });

  test("parcours 5: aux bornes de la fenêtre, glisser vers l'extérieur ne change rien", async ({
    page,
  }) => {
    await openAt(page, "2026-12-09T10:00:00+01:00");
    for (let i = 0; i < 9; i++) await previous(page).click();
    await expect(title(page)).toHaveText("lundi 30 novembre");
    await swipeDay(page, "right");
    await expect(title(page)).toHaveText("lundi 30 novembre");

    for (let i = 0; i < 20; i++) await next(page).click();
    await expect(title(page)).toHaveText("dimanche 20 décembre");
    await swipeDay(page, "left");
    await expect(title(page)).toHaveText("dimanche 20 décembre");
    await swipeDay(page, "right");
    await expect(title(page)).toHaveText("samedi 19 décembre");
  });

  test("en vue semaine, le glissement fait défiler la grille sans changer de semaine", async ({
    page,
  }) => {
    await openAt(page, "2026-12-09T10:00:00+01:00");
    await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Semaine" }).click();
    await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
    const main = page.getByRole("main");
    await expect.poll(() => main.evaluate((el) => el.scrollLeft)).toBe(0);
    await swipeDay(page, "left");
    await expect.poll(() => main.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
  });
});
