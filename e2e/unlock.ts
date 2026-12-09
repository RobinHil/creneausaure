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

/** Sans bascule manuelle (#15), la vue jour ne se teste que sous 64rem. */
export function dayViewOnly(page: Page) {
  test.skip(isWide(page), "vue jour: affichée par défaut sous 64rem seulement");
}

/** La vue semaine ne se teste qu'à partir de 64rem. */
export function weekViewOnly(page: Page) {
  test.skip(!isWide(page), "vue semaine: affichée par défaut à partir de 64rem");
}
