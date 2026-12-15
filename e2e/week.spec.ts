import { expect, test, type Page } from "@playwright/test";
import { passwordField, unlock, weekViewOnly } from "./unlock.ts";

// Démonstration: fenêtre du lundi 30 novembre au dimanche 20 décembre 2026; le samedi
// 12 décembre a un cours (Challenge CTF, cyber), les samedis 5 et 19 n'en ont pas.
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const previous = (page: Page) => page.getByRole("button", { name: "Semaine précédente" });
const next = (page: Page) => page.getByRole("button", { name: "Semaine suivante" });
const weeks = (page: Page) => page.getByRole("group", { name: "Semaine" }).getByRole("button");
const day = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const days = (page: Page) => page.getByRole("main").getByRole("region");
const marker = (page: Page) => page.getByRole("img", { name: /^Il est / });

async function openAt(page: Page, now = "2026-12-09T10:30:00+01:00") {
  weekViewOnly(page);
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
  // Le titre de l'écran de mot de passe est aussi un h1: attendre la page déchiffrée
  await expect(passwordField(page)).toHaveCount(0);
  await expect(title(page)).toBeVisible();
}

test("à partir de 64rem, la page s'ouvre sur la vue semaine", async ({ page }) => {
  await openAt(page);
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
  await expect(title(page)).toHaveCSS("font-size", "22px");
  await expect(page.getByText("mis à jour le 9 déc. à 00:31")).toBeVisible();
  await expect(page.getByRole("button", { name: "Jour suivant" })).toHaveCount(0);
});

test("chaque jour montre Cyber à gauche et Dev à droite sur l'axe qui remplit la hauteur", async ({
  page,
}) => {
  await openAt(page);
  const names = await days(page).evaluateAll((sections) =>
    sections.map((s) => s.getAttribute("aria-label")),
  );
  expect(names).toEqual([
    "lundi 7 décembre",
    "mardi 8 décembre",
    "mercredi 9 décembre",
    "jeudi 10 décembre",
    "vendredi 11 décembre",
    "samedi 12 décembre",
  ]);

  const wednesday = day(page, "mercredi 9 décembre");
  const cyber = (await wednesday.getByRole("list", { name: "Cyber" }).boundingBox())!;
  const dev = (await wednesday.getByRole("list", { name: "Dev" }).boundingBox())!;
  expect(cyber.x + cyber.width).toBeLessThanOrEqual(dev.x);
  await expect(wednesday.getByRole("list", { name: "Cyber" })).toContainText("Réseaux avancés");
  await expect(wednesday.getByRole("list", { name: "Dev" })).toContainText("Génie logiciel");

  // Axe 8:00-20:00 (720 minutes) sur toute la hauteur sous l'en-tête: 8:00 et 16:00 sont à
  // 480 minutes, deux tiers de l'axe.
  const first = (await page
    .getByRole("button", { name: /^Cyber, Réseaux avancés, 08:00/ })
    .first()
    .boundingBox())!;
  const later = (await page
    .getByRole("button", { name: /^Dev, Génie logiciel, 16:00/ })
    .boundingBox())!;
  expect(later.y - first.y).toBeCloseTo((cyber.height * 480) / 720, -0.5);
  expect(first.y).toBeCloseTo(cyber.y, 0);
  const viewportHeight = page.viewportSize()!.height;
  expect(cyber.y + cyber.height).toBeGreaterThan(viewportHeight - 24);
  expect(cyber.y + cyber.height).toBeLessThanOrEqual(viewportHeight);
  // Rien sous la grille: aucune barre de défilement verticale.
  expect(await page.locator("html").evaluate((root) => root.scrollHeight)).toBe(viewportHeight);
});

test("la colonne du samedi n'apparaît que si ce samedi a cours", async ({ page }) => {
  await openAt(page);
  await expect(day(page, "samedi 12 décembre")).toContainText("Challenge CTF");
  await expect(page.getByText("Samedi 12", { exact: true })).toBeVisible();
  await next(page).click();
  await expect(title(page)).toHaveText("Semaine du 14 au 18 décembre");
  await expect(days(page)).toHaveCount(5);
  await expect(day(page, "samedi 19 décembre")).toHaveCount(0);
  await expect(page.getByText("Samedi 19", { exact: true })).toHaveCount(0);
});

test("la tête du jour courant est en encre plein et la ligne de l'heure est sur ce seul jour", async ({
  page,
}) => {
  await openAt(page);
  const head = page.getByText("Mercredi 9", { exact: true }).locator("..");
  await expect(head).toHaveCSS("background-color", "rgb(23, 19, 26)");
  await expect(head).toHaveCSS("color", "rgb(255, 246, 229)");
  await expect(page.getByText("Mardi 8", { exact: true }).locator("..")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );

  await expect(marker(page)).toHaveCount(1);
  await expect(day(page, "mercredi 9 décembre").getByRole("img")).toHaveAccessibleName(
    "Il est 10:30",
  );
  const line = (await marker(page).boundingBox())!;
  const wednesday = (await day(page, "mercredi 9 décembre").boundingBox())!;
  expect(line.x).toBeCloseTo(wednesday.x, 0);
  expect(line.width).toBeCloseTo(wednesday.width, 0);
  // 10:30: 150 minutes après 8:00, sur l'axe de 720 minutes
  expect(line.y + line.height / 2).toBeCloseTo(wednesday.y + (wednesday.height * 150) / 720, -0.5);

  await next(page).click();
  await expect(marker(page)).toHaveCount(0);
  await expect(page.getByText("Mercredi 16", { exact: true }).locator("..")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
});

test("chaque jour a ses bandes libres, la pastille d'un créneau court restant à l'ouverture et à la fermeture", async ({
  page,
}) => {
  await openAt(page);
  for (const name of ["lundi 7 décembre", "mercredi 9 décembre", "vendredi 11 décembre"]) {
    await expect(
      day(page, name).getByRole("list", { name: "Créneaux libres communs" }).getByRole("listitem"),
    ).not.toHaveCount(0);
  }
  const monday = day(page, "lundi 7 décembre")
    .getByRole("list", { name: "Créneaux libres communs" })
    .getByRole("listitem");
  await expect(monday).toHaveCount(3);
  // 8:00-8:30: une demi-heure qui ouvre la journée, sa pastille reste (D058)
  await expect(monday.nth(0).getByText("08:00 - 08:30", { exact: true })).toBeVisible();
  await expect(monday.nth(1).getByText("12:15 - 13:30", { exact: true })).toBeVisible();
  await expect(monday.nth(2).getByText("17:00 - 20:00", { exact: true })).toBeVisible();
  await expect(page.getByText(/Libres ensemble/)).toHaveCount(0);
});

test("les flèches changent de semaine jusqu'aux bornes et le sélecteur suit", async ({ page }) => {
  await openAt(page);
  await expect(weeks(page).nth(1)).toHaveAttribute("aria-pressed", "true");

  await next(page).click();
  await expect(title(page)).toHaveText("Semaine du 14 au 18 décembre");
  await expect(weeks(page).nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(next(page)).toBeDisabled();
  await expect(next(page)).toHaveCSS("opacity", "0.4");

  await previous(page).click();
  await previous(page).click();
  await expect(title(page)).toHaveText("Semaine du 30 novembre au 4 décembre");
  await expect(weeks(page).nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeEnabled();

  await weeks(page).nth(1).click();
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
  await expect(previous(page)).toBeEnabled();

  await page.keyboard.press("ArrowRight");
  await expect(title(page)).toHaveText("Semaine du 14 au 18 décembre");
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
});

test("une carte ouvre le panneau latéral, qui ne masque pas la grille", async ({ page }) => {
  await openAt(page);
  const card = page.getByRole("button", {
    name: "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4",
  });
  await card.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName("Partiel Cryptographie");

  const panel = (await dialog.boundingBox())!;
  expect(panel.width).toBe(360);
  const header = (await page.getByRole("banner").boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(header.y + header.height);
  // La grille se resserre: le samedi, dernier jour, finit avant le panneau.
  await expect
    .poll(async () => {
      const last = (await day(page, "samedi 12 décembre").boundingBox())!;
      return last.x + last.width;
    })
    .toBeLessThanOrEqual(panel.x);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(card).toBeFocused();
});

test("un samedi avec cours, la vue semaine s'ouvre sur la semaine en cours", async ({ page }) => {
  await openAt(page, "2026-12-12T10:30:00+01:00");
  await expect(title(page)).toHaveText("Semaine du 7 au 11 décembre");
  await expect(page.getByText("Samedi 12", { exact: true }).locator("..")).toHaveCSS(
    "background-color",
    "rgb(23, 19, 26)",
  );
  await expect(day(page, "samedi 12 décembre").getByRole("img")).toHaveAccessibleName(
    "Il est 10:30",
  );
});

test("à 64rem, le panneau reste sous l'en-tête même quand le titre passe à la ligne", async ({
  page,
}) => {
  weekViewOnly(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await openAt(page);
  await previous(page).click();
  await expect(title(page)).toHaveText("Semaine du 30 novembre au 4 décembre");
  const card = page.getByRole("button", { name: /^Dev, Compilation, 08:00/ }).first();
  await card.click();
  const panel = (await page.getByRole("dialog").boundingBox())!;
  const header = (await page.getByRole("banner").boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(header.y + header.height);
  // La grille se resserre en 150 ms.
  await expect
    .poll(async () => {
      const last = (await day(page, "vendredi 4 décembre").boundingBox())!;
      return last.x + last.width;
    })
    .toBeLessThanOrEqual(panel.x);
});
