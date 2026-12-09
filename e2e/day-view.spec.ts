import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// Sans snapshot.json, le build prend la démonstration versionnée.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

test("la vue jour montre les cours cyber à gauche et dev à droite", async ({ page }) => {
  await page.goto("/");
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
  await page.goto("/");
  await expect(page.getByText("Génie logiciel")).toBeVisible();
  expect(requests.filter((url) => new URL(url).pathname.endsWith(".json"))).toEqual([]);

  const html = await readFile("dist/index.html", "utf8");
  expect(html).toContain("Génie logiciel");
});
