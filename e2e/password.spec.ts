import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { encryptPage, PAGE_FILE } from "../scripts/encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "../scripts/snapshot-source.ts";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { PLAIN_PAGE_ENV, TEST_ENV } from "./test-secrets.ts";
import { expectDecrypted, isWide, passwordField, settled, unlock } from "./unlock.ts";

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
  // Les polices en clair du gabarit (D038), publiques, peuvent contenir "Dev" par hasard en base64
  const published = (await readFile(PAGE_FILE, "utf8")).replace(
    /data:font\/woff2;base64,[A-Za-z0-9+/=]+/g,
    "",
  );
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
  // Gardien tourné à gauche ou à droite au hasard, dans sa place de 150 px (D050)
  expect(["none", "-1 1"]).toContain(
    await dino.evaluate((svg) => svg.ownerDocument.defaultView!.getComputedStyle(svg).scale),
  );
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
  // Mobiles plus petits en paysage
  { width: 740, height: 360 },
  { width: 667, height: 375 },
  // Mobile étroit en portrait
  { width: 320, height: 640 },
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

      // Pierres et merlons au trait encre de 2 px, ombre franche sans flou
      await expect(wall.locator(".joint").first()).toHaveCSS("stroke", ink);
      await expect(wall.locator(".joint").first()).toHaveCSS("stroke-width", "2px");
      await expect(wall.locator(".murailles")).toHaveCSS(
        "filter",
        `drop-shadow(${ink} 6px 6px 0px)`,
      );

      // Gardien non déformé; rempart sans chevaucher la carte ni déborder, d'une largeur
      // multiple de 42 px: merlons tous les 42 px entre les tours, sans éclat de pierre
      const dino = guard(page).locator("svg").filter({ visible: true });
      expect(await dino.boundingBox()).toMatchObject({ width: 150, height: 150 });
      const box = (await wall.boundingBox())!;
      const form = (await page.locator("form").boundingBox())!;
      expect(box.width % 42).toBe(0);
      if (viewport.width > viewport.height && viewport.height <= 512) {
        expect(box.x + box.width + 6).toBeLessThan(form.x);
      } else {
        expect(box.width).toBe(form.width);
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
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 12, 38)");
  await expect(page.locator("form")).toHaveCSS("background-color", "rgb(21, 24, 66)");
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

/** Clés et valeurs de localStorage. */
const stored = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])),
  );

test("se déconnecter oublie le mot de passe mémorisé, garde les préférences et le redemande (#73)", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await unlock(page, { remember: true });
  await expectDecrypted(page);
  // Préférences choisies avant la déconnexion: vue jour et thème sombre.
  await page.getByRole("button", { name: "Jour", exact: true }).click();
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("radio", { name: "Sombre" }).check();
  expect(Object.keys(await stored(page)).sort()).toEqual([
    "creneausaure.theme",
    "creneausaure.vue",
    "staticrypt_passphrase",
  ]);
  // Expiration que poserait StaticCrypt avec une durée de mémorisation (aucune ici).
  await page.evaluate(() => localStorage.setItem("staticrypt_expiration", "4102444800000"));
  // Ouverte par une URL à requête et fragment de StaticCrypt, qui ne doivent pas la
  // rouvrir aussitôt après la déconnexion.
  await page.goto("/?remember_me#remember_me");
  await expectDecrypted(page);
  await page.getByRole("button", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(passwordField(page)).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(0);
  expect(await stored(page)).toEqual({ "creneausaure.theme": "dark", "creneausaure.vue": "day" });
  const url = new URL(page.url());
  expect(url.pathname + url.search + url.hash).toBe("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // Rechargée ou rouverte, la page redemande le mot de passe.
  await page.reload();
  await expect(passwordField(page)).toBeVisible();
  const next = await context.newPage();
  await next.goto("/");
  await expect(passwordField(next)).toBeVisible();

  // Le mot de passe retapé rouvre la page sur les préférences gardées.
  await unlock(page);
  await expectDecrypted(page);
  await expect(page.getByRole("button", { name: "Jour", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("se déconnecter au clavier, sans mot de passe mémorisé, ramène aussi à l'écran de mot de passe (#73)", async ({
  page,
}) => {
  await unlock(page);
  await expectDecrypted(page);
  await page.getByRole("button", { name: "Réglages" }).focus();
  await page.keyboard.press("Enter");
  // Tab passe du groupe des thèmes aux bascules des créneaux libres et de Dino+, puis au
  // bouton de déconnexion, focus visible.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const logout = page.getByRole("button", { name: "Se déconnecter" });
  await expect(logout).toBeFocused();
  await expect(logout).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(passwordField(page)).toBeVisible();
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

/** Le champ de saisie, sans les types du DOM dans les e2e. */
type SelectableField = { setSelectionRange(start: number, end: number): void };

/** Dinos de saisie (#76), un par caractère masqué. */
const typedDinos = (page: Page) => page.locator(".dinos svg");

/** Teinte de chaque dino de saisie, dans l'ordre du champ. */
const dinoShades = (page: Page) =>
  typedDinos(page).evaluateAll((dinos) =>
    dinos.map((dino) => dino.ownerDocument.defaultView!.getComputedStyle(dino).color),
  );

/** Chaque dino sur sa case de 24 px, décalée comme le texte défilé du champ. */
async function expectDinosOnCells(page: Page) {
  await settled(page);
  const geometry = await passwordField(page).evaluate((field) => {
    const box = field.getBoundingClientRect();
    const style = field.ownerDocument.defaultView!.getComputedStyle(field);
    const start = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const dinos = [...field.ownerDocument.querySelectorAll(".dinos svg")].map(
      (dino) => dino.getBoundingClientRect().left - start + field.scrollLeft,
    );
    return { dinos, scrollWidth: field.scrollWidth, scrollLeft: field.scrollLeft };
  });
  geometry.dinos.forEach((left, index) => expect(left, `dino ${index}`).toBeCloseTo(index * 24, 1));
  // Le texte masqué du champ occupe exactement ces cases
  if (geometry.scrollLeft > 0) expect(geometry.scrollWidth).toBe(geometry.dinos.length * 24);
  return geometry;
}

test("chaque caractère tapé devient un petit dino dans un vrai champ mot de passe (#76)", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const field = passwordField(page);
  // Toujours le champ du navigateur, pour les gestionnaires de mots de passe et les lecteurs d'écran
  await expect(field).toHaveAttribute("type", "password");
  await expect(field).toHaveAttribute("autocomplete", "current-password");
  await expect(page.locator(".dinos")).toHaveAttribute("aria-hidden", "true");
  await expect(field).toHaveCSS("-webkit-text-fill-color", "rgba(0, 0, 0, 0)");
  // Chasse fixe: le caractère montré en clair un instant par les claviers mobiles tient sa case
  await expect(field).toHaveCSS("font-family", "ui-monospace, monospace");
  // Une sélection reste visible sans montrer le masque natif
  expect(
    await field.evaluate((input) => {
      const selection = input.ownerDocument.defaultView!.getComputedStyle(input, "::selection");
      return [selection.backgroundColor, selection.webkitTextFillColor];
    }),
  ).toEqual(["rgb(255, 194, 220)", "rgba(0, 0, 0, 0)"]);
  const height = (await field.boundingBox())!.height;

  await field.pressSequentially("dino");
  await expect(typedDinos(page)).toHaveCount(4);
  await expect(field).toHaveValue("dino");
  // Les teintes des espèces tour à tour, contour encre
  expect(await dinoShades(page)).toEqual([
    ROSE,
    "rgb(165, 139, 255)",
    "rgb(255, 210, 63)",
    "rgb(108, 194, 74)",
  ]);
  await expect(typedDinos(page).first().locator("path")).toHaveCSS("stroke", ENCRE);
  expect(await expectDinosOnCells(page)).toMatchObject({ scrollLeft: 0 });

  // Éclosion courte du seul dino qui vient d'apparaître
  await field.press("x");
  const hatching = await typedDinos(page)
    .last()
    .evaluate((dino) => {
      const running = [];
      for (const { effect } of dino.ownerDocument.defaultView!.document.getAnimations()) {
        running.push([effect.target === dino, effect.getTiming().duration]);
      }
      return running;
    });
  expect(hatching).toEqual([[true, 160]]);

  // Dinos centrés dans le champ, qui garde sa hauteur
  const box = (await field.boundingBox())!;
  const dino = (await typedDinos(page).first().boundingBox())!;
  expect(box.height).toBe(height);
  expect(dino.y + dino.height / 2).toBeCloseTo(box.y + box.height / 2, 0);
});

test("avec prefers-reduced-motion, les dinos apparaissent sans animation (#76)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await passwordField(page).pressSequentially("abc");
  await expect(typedDinos(page)).toHaveCount(3);
  expect(
    await page.locator(".dinos").evaluate((row) => row.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test("effacement, collage et sélection: autant de dinos que de caractères, chacun à sa place (#76)", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const field = passwordField(page);
  await field.pressSequentially("abcd");
  const [first, second, third, fourth] = await dinoShades(page);

  // Insertion au milieu: le nouveau dino s'intercale, les autres gardent leur teinte
  await field.press("ArrowLeft");
  await field.press("ArrowLeft");
  await field.press("x");
  await expect(field).toHaveValue("abxcd");
  expect(await dinoShades(page)).toEqual([first, second, first, third, fourth]);

  // Effacements arrière et avant
  await field.press("Backspace");
  await field.press("Delete");
  await expect(field).toHaveValue("abd");
  expect(await dinoShades(page)).toEqual([first, second, fourth]);

  // Sélection remplacée par un collage
  await field.evaluate((input) => (input as unknown as SelectableField).setSelectionRange(1, 3));
  await page.keyboard.insertText("123456");
  await expect(field).toHaveValue("a123456");
  await expect(typedDinos(page)).toHaveCount(7);
  expect((await dinoShades(page))[0]).toBe(first);

  // Tout sélectionné puis effacé
  await field.press("ControlOrMeta+a");
  await field.press("Backspace");
  await expect(field).toHaveValue("");
  await expect(typedDinos(page)).toHaveCount(0);

  // Valeur posée d'un coup, comme par un gestionnaire de mots de passe
  await field.fill("rempli par un gestionnaire");
  await expect(typedDinos(page)).toHaveCount(26);
  // Un caractère composé ou un emoji ne fait qu'un caractère masqué, donc un dino
  await field.fill("é\u{1F995}");
  await expect(typedDinos(page)).toHaveCount(2);
  await expectDinosOnCells(page);
});

test("un mot de passe plus long que le champ fait défiler les dinos avec le curseur (#76)", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const field = passwordField(page);
  await field.pressSequentially("un mot de passe bien plus long que le champ");
  await expect(typedDinos(page)).toHaveCount(43);
  const end = await expectDinosOnCells(page);
  // Curseur au bout, visible: le dernier dino s'arrête au bord du texte du champ
  expect(end.scrollLeft).toBeGreaterThan(0);
  const box = (await field.boundingBox())!;
  const last = (await typedDinos(page).last().boundingBox())!;
  // (à 1 px près: le navigateur garde la place du curseur après le dernier caractère)
  expect(Math.abs(last.x + last.width - (box.x + box.width - 14))).toBeLessThanOrEqual(1);

  await field.press("Home");
  await expect.poll(() => field.evaluate((input) => input.scrollLeft)).toBe(0);
  await expectDinosOnCells(page);
});

test("après un mauvais mot de passe, les dinos restent sur leurs cases dans le champ en erreur (#76)", async ({
  page,
}) => {
  await unlock(page, { password: "pas le bon" });
  await expect(page.getByRole("alert")).toHaveText("Raté, ce n'est pas le bon mot de passe.");
  await expect(passwordField(page)).toHaveCSS("border-top-width", "3px");
  await expect(typedDinos(page)).toHaveCount(10);
  await expectDinosOnCells(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`les dinos de saisie tiennent dans le champ à tous les formats, thème ${colorScheme} (#76)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const ink = colorScheme === "light" ? ENCRE : "rgb(255, 246, 229)";
    for (const viewport of FORMATS) {
      await page.setViewportSize(viewport);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const field = passwordField(page);
      await field.pressSequentially("dinosaure");
      await expect(typedDinos(page)).toHaveCount(9);
      await expect(typedDinos(page).first().locator("path")).toHaveCSS("stroke", ink);
      await expectDinosOnCells(page);
      const box = (await field.boundingBox())!;
      expect(box.height).toBe(48);
      // Le champ reste dans la carte, avec la marge intérieure du formulaire à droite
      const form = (await page.locator("form").boundingBox())!;
      expect(box.x + box.width, `${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(
        form.x + form.width - 16,
      );
      for (const dino of await typedDinos(page).all()) {
        const area = (await dino.boundingBox())!;
        expect(area.y).toBeGreaterThan(box.y + 2);
        expect(area.y + area.height).toBeLessThan(box.y + box.height - 2);
      }
      // Plus long que le champ: le texte masqué défile case par case avec les dinos
      await field.pressSequentially(" bien gardé derrière le rempart");
      expect((await expectDinosOnCells(page)).scrollLeft).toBeGreaterThan(0);
      const scroll = await page
        .locator("html")
        .evaluate((root) => ({ width: root.scrollWidth, height: root.scrollHeight }));
      expect(scroll).toEqual(viewport);
    }
  });
}
