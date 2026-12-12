import { expect, test } from "@playwright/test";
import { dayView, unlock } from "./unlock.ts";

// Sans snapshot.json, le build prend la démonstration versionnée, chiffrée par global-setup.ts.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

test("parcours 4: la vue jour montre les cours cyber à gauche et dev à droite", async ({
  page,
}) => {
  await dayView(page);
  await unlock(page);
  await expect(page).toHaveTitle("Créneausaure");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("mercredi 9 décembre");
  await expect(page.getByText("mis à jour le 9 déc. à 00:31")).toBeVisible();

  const cyber = page.getByRole("region", { name: "Cyber" });
  const dev = page.getByRole("region", { name: "Dev" });
  await expect(page.getByRole("heading", { name: "Cyber" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dev" })).toBeVisible();
  await expect(cyber.getByRole("listitem").first()).toBeVisible();
  await expect(dev.getByRole("listitem").first()).toBeVisible();
  await expect(cyber.getByText("Réseaux avancés")).toBeVisible();
  await expect(dev.getByText("Algorithmique avancée")).toBeVisible();

  const left = await cyber.boundingBox();
  const right = await dev.boundingBox();
  expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x);
});

test("les données sont dans index.html, sans requête vers un JSON", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await unlock(page);
  await expect(page.getByText("Génie logiciel")).toBeVisible();
  expect(requests.filter((url) => new URL(url).pathname.endsWith(".json"))).toEqual([]);
});

test("parcours 4: les créneaux libres communs traversent les deux colonnes", async ({ page }) => {
  await dayView(page);
  await unlock(page);
  const bands = page.getByRole("list", { name: "Créneaux libres communs" }).getByRole("listitem");
  await expect(bands).toHaveCount(2);
  // Annoncées "Créneau libre commun, ...", les bandes ne montrent que leurs horaires (#70).
  await expect(bands.nth(0)).toMatchAriaSnapshot(
    `- listitem: "Créneau libre commun, 12:15 - 13:30"`,
  );
  await expect(bands.nth(1)).toMatchAriaSnapshot(
    `- listitem: "Créneau libre commun, 17:30 - 20:00"`,
  );
  await expect(bands.nth(0).getByText("12:15 - 13:30", { exact: true })).toBeVisible();
  await expect(page.getByText(/Libres ensemble/)).toHaveCount(0);

  const band = await bands.nth(0).boundingBox();
  const cyber = await page.getByRole("region", { name: "Cyber" }).boundingBox();
  const dev = await page.getByRole("region", { name: "Dev" }).boundingBox();
  expect(band!.x).toBeLessThanOrEqual(cyber!.x);
  expect(band!.x + band!.width).toBeGreaterThanOrEqual(dev!.x + dev!.width);
});
