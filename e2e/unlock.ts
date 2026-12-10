import { expect, test, type Page } from "@playwright/test";
import { TEST_ENV } from "./test-secrets.ts";

/** Champ de l'écran de mot de passe (scripts/password-template.html). */
export const passwordField = (page: Page) => page.getByLabel("Mot de passe", { exact: true });

/** Ouvre la page chiffrée avec le mot de passe de test. */
export async function unlock(
  page: Page,
  { remember = false, password = TEST_ENV.STATICRYPT_PASSWORD } = {},
) {
  // L'écran s'affiche dès DOMContentLoaded: load attend aussi la feuille des polices
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await passwordField(page).fill(password);
  await page.getByLabel("Se souvenir de moi").setChecked(remember);
  await page.getByRole("button", { name: "Entrer" }).click();
}

/** La vue jour ou semaine est affichée avec ses cartes: la page a été déchiffrée. */
export async function expectDecrypted(page: Page) {
  await expect(page.getByRole("main").getByRole("button").first()).toBeVisible();
}

/** Largeur de 64rem à partir de laquelle la page s'ouvre en vue semaine (docs/SPEC.md). */
export const isWide = (page: Page) => page.viewportSize()!.width >= 1024;

/** Clé de la vue mémorisée (src/lib/preferences.ts). */
export const VIEW_KEY = "creneausaure.vue";

/**
 * Ouvre la page en vue jour: par défaut sous 64rem, mémorisée comme choix au-delà.
 * À appeler avant d'ouvrir la page.
 */
export async function dayView(page: Page) {
  if (isWide(page)) {
    await page.addInitScript((key) => localStorage.setItem(key, "day"), VIEW_KEY);
  }
}

/** La vue semaine ne se teste qu'à partir de 64rem. */
export function weekViewOnly(page: Page) {
  test.skip(!isWide(page), "vue semaine: affichée par défaut à partir de 64rem");
}

/** Attend la fin des animations en cours, comme l'arrivée d'un jour, avant de mesurer la page. */
export async function settled(page: Page) {
  await expect
    .poll(() => page.locator("html").evaluate((root) => root.getAnimations({ subtree: true })))
    .toEqual([]);
}
