import { expect, test, type Page } from "@playwright/test";
import { TEST_ENV } from "./test-secrets.ts";

/** Ouvre la page chiffrée avec le mot de passe de test. */
export async function unlock(
  page: Page,
  { remember = false, password = TEST_ENV.STATICRYPT_PASSWORD } = {},
) {
  await page.goto("/");
  await page.getByPlaceholder("Mot de passe").fill(password);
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
