import { expect, type Page } from "@playwright/test";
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

/** La vue jour est affichée: la page a été déchiffrée. */
export async function expectDecrypted(page: Page) {
  await expect(page.getByRole("region", { name: "Cyber" })).toBeVisible();
}
