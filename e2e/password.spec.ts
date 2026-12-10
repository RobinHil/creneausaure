import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { encryptPage, PAGE_FILE } from "../scripts/encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "../scripts/snapshot-source.ts";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { PLAIN_PAGE_ENV, TEST_ENV } from "./test-secrets.ts";
import { expectDecrypted, isWide, passwordField, unlock } from "./unlock.ts";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

test("les données sont dans la page en clair et absentes de la page publiée", async () => {
  const demo = JSON.parse(await readFile(DEMO_SNAPSHOT_FILE, "utf8")) as Snapshot;
  const texts = new Set(["mis à jour", "Cyber", "Dev"]);
  // Le lien Teams est une donnée d'EDT comme les autres: chiffré, jamais en clair.
  for (const { title, rooms, teacher, onlineUrl } of demo.courses) {
    for (const text of [title, ...rooms, teacher, onlineUrl]) if (text) texts.add(text);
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

const ENCRE = "rgb(23, 19, 26)";
const ROSE = "rgb(255, 46, 136)";
const ERREUR = "rgb(201, 21, 106)";

/** Le seul gardien montré, tiré parmi les sept. */
const guard = (page: Page) => page.locator("[data-guard-dino]").filter({ visible: true });

test("parcours 1: la première visite demande le mot de passe puis ouvre la vue de l'appareil sur aujourd'hui", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(guard(page)).toHaveCount(1);
  const dino = guard(page).locator("svg").filter({ visible: true });
  await expect(dino).toHaveClass("content");
  expect(await dino.boundingBox()).toMatchObject({ width: 150, height: 150 });
  const form = page.locator("form");
  await expect(form).toHaveCSS("box-shadow", `${ENCRE} 6px 6px 0px 0px`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Créneausaure");
  await expect(
    page.getByText("Le gardien du rempart demande le mot de passe. Une seule fois, promis."),
  ).toBeVisible();
  await expect(passwordField(page)).toBeFocused();
  expect((await passwordField(page).boundingBox())!.height).toBe(48);
  await expect(page.getByLabel("Se souvenir de moi")).toBeChecked();
  const enter = page.getByRole("button", { name: "Entrer" });
  await expect(enter).toHaveCSS("background-color", ROSE);
  await expect(enter).toHaveCSS("color", ENCRE);
  await expect(page.getByRole("main")).toHaveCount(0);

  // Case laissée cochée, telle que proposée
  await passwordField(page).fill(TEST_ENV.STATICRYPT_PASSWORD);
  await enter.click();
  await expectDecrypted(page);
  await expect(passwordField(page)).toHaveCount(0);
  const today = page.getByRole("img", { name: "Il est 10:00" });
  if (isWide(page)) {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Semaine du 7 au 11 décembre");
    await expect(
      page.getByRole("region", { name: "mercredi 9 décembre", exact: true }).getByRole("img"),
    ).toHaveAccessibleName("Il est 10:00");
  } else {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("mercredi 9 décembre");
  }
  await expect(today).toHaveCount(1);
});

test("parcours 3: un mauvais mot de passe affiche une erreur, garde le champ et ne montre rien", async ({
  page,
}) => {
  await unlock(page, { password: "pas le bon mot de passe" });

  await expect(page.getByRole("alert")).toHaveText("Raté, ce n'est pas le bon mot de passe.");
  await expect(passwordField(page)).toHaveValue("pas le bon mot de passe");
  await expect(passwordField(page)).toHaveCSS("border-top-width", "3px");
  await expect(passwordField(page)).toHaveCSS("border-top-color", ERREUR);
  await expect(passwordField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(guard(page).locator("svg").filter({ visible: true })).toHaveClass("inquiet");
  await expect(page.getByRole("button", { name: "Entrer" })).toBeEnabled();
  await expect(page.getByText("Génie logiciel")).toHaveCount(0);
  await expect(page.getByRole("main")).toHaveCount(0);
});

/** Formats de l'exigence transverse du jalon M4: large, moyen, mobile portrait et paysage. */
const FORMATS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

for (const colorScheme of ["light", "dark"] as const) {
  test(`le gardien se tient sur un rempart crénelé à tous les formats, thème ${colorScheme} (#75)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const ink = colorScheme === "light" ? ENCRE : "rgb(255, 246, 229)";
    for (const viewport of FORMATS) {
      await page.setViewportSize(viewport);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const wall = page.locator(".mur");
      await expect(wall).toBeVisible();

      // Créneaux réguliers: merlons de la ligne visible à intervalles égaux, au pixel près
      const merlons = await wall.locator(".merlons i").evaluateAll((items) =>
        items
          .filter((item) => item.offsetTop === 0)
          .map((item) => {
            const { left, right, width, height } = item.getBoundingClientRect();
            return { left, right, width, height };
          }),
      );
      expect(merlons.length).toBeGreaterThanOrEqual(4);
      const gaps = merlons.slice(1).map((merlon, i) => merlon.left - merlons[i]!.right);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
      for (const { width, height } of merlons) {
        expect({ width, height }).toEqual({ width: 26, height: 18 });
      }

      // Pierres et merlons au trait encre de 2 px, ombre franche sans flou
      const merlon = wall.locator(".merlons i").first();
      await expect(merlon).toHaveCSS("border-top-width", "2px");
      await expect(merlon).toHaveCSS("border-top-color", ink);
      await expect(merlon).toHaveCSS("box-shadow", `${ink} 6px 6px 0px 0px`);
      await expect(wall.locator(".joint").first()).toHaveCSS("stroke", ink);
      await expect(wall.locator(".joint").first()).toHaveCSS("stroke-width", "2px");
      await expect(wall.locator(".murailles")).toHaveCSS(
        "filter",
        `drop-shadow(${ink} 6px 6px 0px)`,
      );

      // Gardien non déformé; rempart à la largeur de la carte, sans la chevaucher ni déborder
      const dino = guard(page).locator("svg").filter({ visible: true });
      expect(await dino.boundingBox()).toMatchObject({ width: 150, height: 150 });
      const box = (await wall.boundingBox())!;
      const form = (await page.locator("form").boundingBox())!;
      expect(box.width % 14).toBe(0);
      expect(box.width).toBe(form.width);
      if (viewport.width > viewport.height && viewport.height <= 512) {
        expect(box.x + box.width + 6).toBeLessThan(form.x);
      } else {
        expect(box.y + box.height + 6).toBeLessThan(form.y);
      }
      // Tout tient dans l'écran, paysage compris: le gardien n'est pas repoussé hors de vue
      const scroll = await page
        .locator("html")
        .evaluate((root) => ({ width: root.scrollWidth, height: root.scrollHeight }));
      expect(scroll).toEqual(viewport);
      await expect(page.locator(".rempart")).toBeInViewport({ ratio: 1 });
    }
  });
}

test("pendant le déchiffrement, le bouton affiche Ouverture... et reste désactivé", async ({
  page,
}) => {
  // Dérivation de la clé retenue jusqu'au signal du test
  await page.addInitScript(() => {
    const subtle = crypto.subtle;
    const derive = subtle.deriveBits.bind(subtle);
    const gate = new Promise<void>((release) => {
      Object.assign(globalThis, { releaseDecryption: release });
    });
    subtle.deriveBits = async (...args: Parameters<typeof derive>) => {
      await gate;
      return derive(...args);
    };
  });
  await unlock(page);
  const opening = page.getByRole("button", { name: "Ouverture..." });
  await expect(opening).toBeDisabled();
  await page.evaluate(() =>
    (globalThis as unknown as { releaseDecryption: () => void }).releaseDecryption(),
  );
  await expectDecrypted(page);
});

test("sans DecompressionStream, le bon mot de passe annonce un navigateur trop ancien (D020)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    delete (globalThis as { DecompressionStream?: unknown }).DecompressionStream;
  });
  await unlock(page);

  await expect(page.getByRole("alert")).toHaveText(
    "Ce navigateur est trop ancien pour ouvrir l'EDT.",
  );
  await expect(page.getByRole("button", { name: "Entrer" })).toBeDisabled();
  await expect(passwordField(page)).not.toHaveAttribute("aria-invalid");
  await expect(page.getByRole("main")).toHaveCount(0);
});

test("sans localStorage, l'écran s'affiche et le bon mot de passe ouvre la page", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const refuse = () => {
      throw new DOMException("Stockage refusé", "SecurityError");
    };
    Storage.prototype.getItem = refuse;
    Storage.prototype.setItem = refuse;
  });
  // Case laissée cochée: l'enregistrement échoue après l'ouverture, sans la bloquer
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Se souvenir de moi")).toBeChecked();
  await passwordField(page).fill(TEST_ENV.STATICRYPT_PASSWORD);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expectDecrypted(page);
});

test("en thème sombre, l'écran prend les tokens sombres", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS("background-color", ENCRE);
  await expect(page.locator("form")).toHaveCSS("background-color", "rgb(36, 30, 41)");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(255, 246, 229)");
  // Texte du bouton sombre dans les deux thèmes (rose-encre)
  await expect(page.getByRole("button", { name: "Entrer" })).toHaveCSS("color", ENCRE);

  await unlock(page, { password: "pas le bon mot de passe" });
  await expect(page.getByRole("alert")).toHaveCSS("color", "rgb(255, 106, 171)");
});

test("sans se souvenir de moi, la visite suivante redemande le mot de passe", async ({
  page,
  context,
}) => {
  await unlock(page);
  await expectDecrypted(page);

  const next = await context.newPage();
  await next.goto("/");
  await expect(passwordField(next)).toBeVisible();
});

test("parcours 2: avec se souvenir de moi, la visite suivante s'ouvre sans mot de passe", async ({
  page,
  context,
}) => {
  await unlock(page, { remember: true });
  await expectDecrypted(page);
  // Clé du gabarit par défaut de StaticCrypt, gardée par le gabarit à la charte (D013)
  expect(await page.evaluate(() => localStorage.getItem("staticrypt_passphrase"))).toBeTruthy();

  const next = await context.newPage();
  await next.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await next.goto("/");
  await expectDecrypted(next);
  await expect(passwordField(next)).toHaveCount(0);
});

test("parcours 2: après un rechiffrement avec le même mot de passe et le même sel, la page s'ouvre seule", async ({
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
  await expect(passwordField(page)).toHaveCount(0);
});
