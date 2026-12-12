import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, expectDecrypted, isWide, unlock } from "./unlock.ts";

// Démonstration: fenêtre du lundi 30 novembre au dimanche 20 décembre 2026.
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const views = (page: Page) => page.getByRole("group", { name: "Vue" });
const dayButton = (page: Page) => views(page).getByRole("button", { name: "Jour" });
const weekButton = (page: Page) => views(page).getByRole("button", { name: "Semaine" });

async function openAt(page: Page, { remember = false } = {}) {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await unlock(page, { remember });
  await expectDecrypted(page);
}

/** Recharge la page, rouverte sans mot de passe grâce à "Se souvenir de moi". */
async function reload(page: Page) {
  await page.reload();
  await expectDecrypted(page);
}

test("sans choix mémorisé, la vue est semaine à partir de 64rem et jour en dessous", async ({
  page,
}) => {
  await openAt(page);
  const [shown, other] = isWide(page) ? [weekButton, dayButton] : [dayButton, weekButton];
  await expect(shown(page)).toHaveAttribute("aria-pressed", "true");
  await expect(other(page)).toHaveAttribute("aria-pressed", "false");
  await expect(title(page)).toHaveText(
    isWide(page) ? "Semaine du 7 au 11 décembre" : "mercredi 9 décembre",
  );
});

test("parcours 7: le sélecteur passe à la semaine du jour affiché et revient sur ce même jour", async ({
  page,
}) => {
  await openAt(page);
  await dayButton(page).click();
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  // Hors de la semaine d'ouverture: la vue semaine suit le jour affiché, pas aujourd'hui.
  await page.getByRole("group", { name: "Semaine" }).getByRole("button").nth(2).click();
  await page.getByRole("button", { name: "Jour suivant" }).click();
  await expect(title(page)).toHaveText("jeudi 17 décembre");

  await weekButton(page).click();
  await expect(weekButton(page)).toHaveAttribute("aria-pressed", "true");
  await expect(title(page)).toHaveText("Semaine du 14 au 18 décembre");
  await expect(page.getByRole("region", { name: "jeudi 17 décembre", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Jour suivant" })).toHaveCount(0);

  await dayButton(page).click();
  await expect(dayButton(page)).toHaveAttribute("aria-pressed", "true");
  await expect(title(page)).toHaveText("jeudi 17 décembre");
});

test("le sélecteur de vue se parcourt au clavier", async ({ page }) => {
  await openAt(page);
  await page.locator("body").focus();
  // Sur une ligne, les deux flèches précèdent le sélecteur de vue; sous 64rem,
  // l'installation et les réglages, au bout de la première ligne.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  await expect(dayButton(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("mercredi 9 décembre");
  await page.keyboard.press("Tab");
  await expect(weekButton(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
});

test("parcours 7: la vue choisie est restaurée au rechargement, même contre la largeur", async ({
  page,
}) => {
  await openAt(page, { remember: true });
  const [other, expected] = isWide(page)
    ? [dayButton, "mercredi 9 décembre"]
    : [weekButton, "Semaine du 7 au 11 décembre"];
  await other(page).click();
  await expect(title(page)).toHaveText(expected);
  expect(await page.evaluate((key) => localStorage.getItem(key), VIEW_KEY)).toBe(
    isWide(page) ? "day" : "week",
  );

  await reload(page);
  await expect(other(page)).toHaveAttribute("aria-pressed", "true");
  await expect(title(page)).toHaveText(expected);
});

test("sans localStorage pour la vue, le choix vaut pour la visite et le défaut revient", async ({
  page,
}) => {
  // Seule la clé de la vue est refusée: StaticCrypt garde son "Se souvenir de moi".
  await page.addInitScript((key) => {
    const { getItem, setItem } = Storage.prototype;
    const refuse = () => {
      throw new DOMException("Stockage refusé", "SecurityError");
    };
    Storage.prototype.getItem = function (name) {
      return name === key ? refuse() : getItem.call(this, name);
    };
    Storage.prototype.setItem = function (name, value) {
      return name === key ? refuse() : setItem.call(this, name, value);
    };
  }, VIEW_KEY);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await openAt(page, { remember: true });
  const [other, byWidth] = isWide(page)
    ? [dayButton, "Semaine du 7 au 11 décembre"]
    : [weekButton, "mercredi 9 décembre"];
  await other(page).click();
  await expect(other(page)).toHaveAttribute("aria-pressed", "true");
  await expect(title(page)).not.toHaveText(byWidth);

  await reload(page);
  await expect(title(page)).toHaveText(byWidth);
  expect(errors).toEqual([]);
});

test("à 320 px, la vue semaine reste utilisable sans élargir la page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openAt(page);
  await weekButton(page).click();
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");

  // La page ne défile pas à l'horizontale: seule la grille de la semaine le fait.
  const widths = await page.getByRole("main").evaluate((main) => ({
    page: main.ownerDocument.documentElement.scrollWidth,
    main: main.scrollWidth,
  }));
  expect(widths.page).toBe(320);
  expect(widths.main).toBeGreaterThan(320);

  const header = page.getByRole("banner");
  for (const button of await header.getByRole("button").all()) {
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    // Pastilles des réglages et de l'installation de 36 px, dont la cible de 44 px est
    // vérifiée par a11y.spec.ts.
    const label = (await button.getAttribute("aria-label")) ?? "";
    const pastille = label === "Réglages" || label === "Installer l'application";
    expect(box.height).toBeGreaterThanOrEqual(pastille ? 36 : 40);
  }

  // Une carte reste lisible et ouvre son détail.
  const card = page.getByRole("button", { name: /Réseaux avancés/ }).first();
  expect((await card.boundingBox())!.width).toBeGreaterThanOrEqual(50);
  await card.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
