import { expect, test } from "@playwright/test";

test("la page principale affiche le nom et les deux classes", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Créneausaure");
  await expect(page.getByRole("heading", { level: 1, name: "Créneausaure" })).toBeVisible();
  await expect(page.getByText("Cyber", { exact: true })).toBeVisible();
  await expect(page.getByText("Dev", { exact: true })).toBeVisible();
});
