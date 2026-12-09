import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { encryptPage, PAGE_FILE } from "../scripts/encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "../scripts/snapshot-source.ts";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { PLAIN_PAGE_ENV, TEST_ENV } from "./test-secrets.ts";
import { expectDecrypted, unlock } from "./unlock.ts";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

test("les données sont dans la page en clair et absentes de la page publiée", async () => {
  const demo = JSON.parse(await readFile(DEMO_SNAPSHOT_FILE, "utf8")) as Snapshot;
  const texts = new Set(["mis à jour", "Cyber", "Dev"]);
  for (const { title, room, teacher } of demo.courses) {
    for (const text of [title, room, teacher]) if (text) texts.add(text);
  }
  // Tout est intégré à index.html avant chiffrement (D002), puis rien n'en reste en clair
  const plain = await readFile(process.env[PLAIN_PAGE_ENV]!, "utf8");
  const published = await readFile(PAGE_FILE, "utf8");
  for (const text of texts) {
    expect(plain).toContain(text);
    expect(published).not.toContain(text);
  }
  expect(published).not.toContain(TEST_ENV.STATICRYPT_PASSWORD);
});

test("un mauvais mot de passe affiche une erreur, garde le champ et ne montre rien", async ({
  page,
}) => {
  const messages: string[] = [];
  page.on("dialog", async (dialog) => {
    messages.push(dialog.message());
    await dialog.accept();
  });
  await unlock(page, { password: "pas le bon mot de passe" });

  await expect.poll(() => messages).toEqual(["Raté, ce n'est pas le bon mot de passe."]);
  await expect(page.getByPlaceholder("Mot de passe")).toHaveValue("pas le bon mot de passe");
  await expect(page.getByText("Génie logiciel")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Cyber" })).toHaveCount(0);
});

test("sans se souvenir de moi, la visite suivante redemande le mot de passe", async ({
  page,
  context,
}) => {
  await unlock(page);
  await expectDecrypted(page);

  const next = await context.newPage();
  await next.goto("/");
  await expect(next.getByPlaceholder("Mot de passe")).toBeVisible();
});

test("avec se souvenir de moi, la visite suivante s'ouvre sans mot de passe", async ({
  page,
  context,
}) => {
  await unlock(page, { remember: true });
  await expectDecrypted(page);

  const next = await context.newPage();
  await next.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await next.goto("/");
  await expectDecrypted(next);
  await expect(next.getByPlaceholder("Mot de passe")).toHaveCount(0);
});

test("après un rechiffrement avec le même mot de passe et le même sel, la page s'ouvre seule", async ({
  page,
}) => {
  await unlock(page, { remember: true });
  await expectDecrypted(page);

  let served = false;
  // Rechiffrement de la même page, comme chaque nuit: chiffré différent, même sel
  const dir = await mkdtemp(join(tmpdir(), "creneausaure-e2e-"));
  try {
    const copy = join(dir, "index.html");
    await copyFile(process.env[PLAIN_PAGE_ENV]!, copy);
    await encryptPage(copy, TEST_ENV);
    const reencrypted = await readFile(copy, "utf8");
    expect(reencrypted).not.toBe(await readFile(PAGE_FILE, "utf8"));
    await page.route(
      (url) => url.pathname === "/",
      (route) => {
        served = true;
        return route.fulfill({ contentType: "text/html", body: reencrypted });
      },
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }

  await page.reload();
  expect(served).toBe(true);
  await expectDecrypted(page);
  await expect(page.getByPlaceholder("Mot de passe")).toHaveCount(0);
});
