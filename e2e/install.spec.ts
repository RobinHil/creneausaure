import { readdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { TEST_ENV } from "./test-secrets.ts";
import { expectDecrypted, passwordField, settled, unlock } from "./unlock.ts";

// Le headless shell par défaut ne juge pas l'installabilité (il répond toujours sans
// erreur): ces tests prennent le nouveau headless de Chromium, qui fait le vrai contrôle.
test.use({ channel: "chromium" });

/** Manifeste, icône Apple et titre d'application dans le head de la page affichée. */
async function expectInstallHead(page: Page) {
  const head = page.locator("head");
  await expect(head.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "./manifest.webmanifest",
  );
  await expect(head.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "./apple-touch-icon.png",
  );
  await expect(head.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
    "content",
    "Créneausaure",
  );
}

test("la page de mot de passe et la page déchiffrée lient le manifeste et l'icône Apple", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expectInstallHead(page);
  await unlock(page);
  await expectDecrypted(page);
  await expectInstallHead(page);
});

test("Chrome juge la page installable, avant et après déchiffrement, avec le manifeste servi et ses icônes", async ({
  page,
  request,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const cdp = await page.context().newCDPSession(page);
  const { url, errors } = await cdp.send("Page.getAppManifest");
  expect(url).toMatch(/\/manifest\.webmanifest$/);
  expect(errors).toEqual([]);
  // Un contexte Playwright est toujours privé; c'est la seule raison admise.
  const expectInstallable = async () => {
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors.map(({ errorId }) => errorId)).toEqual(["in-incognito"]);
  };
  await expectInstallable();
  await unlock(page);
  await expectDecrypted(page);
  await expectInstallable();

  const manifest = (await (await request.get(url)).json()) as {
    icons: { src: string; sizes: string }[];
  };
  expect(manifest.icons).toHaveLength(3);
  for (const { src, sizes } of manifest.icons) {
    const icon = await request.get(new URL(src, url).href);
    expect(icon.ok(), src).toBe(true);
    expect(icon.headers()["content-type"]).toBe("image/png");
    const png = await icon.body();
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
  }
});

test("aucun service worker: ni dans dist/, ni enregistré par la page déchiffrée", async ({
  page,
}) => {
  const files = await readdir("dist", { recursive: true });
  expect(files.filter((file) => /\.m?js$/.test(file))).toEqual([]);
  await unlock(page);
  await expectDecrypted(page);
  // Chaîne évaluée dans la page: les e2e sont typés sans la bibliothèque DOM.
  const registrations = "navigator.serviceWorker.getRegistrations().then((all) => all.length)";
  expect(await page.evaluate(registrations)).toBe(0);
  expect(page.context().serviceWorkers()).toEqual([]);
});

const INSTALL = "Installer l'application";

/** Simule l'événement de Chromium qui permet l'installation; compte les appels à prompt(). */
const offerInstall = (page: Page) =>
  page.evaluate(`(() => {
    window.prompts = 0;
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = () => {
      window.prompts += 1;
      return Promise.resolve({ outcome: "dismissed" });
    };
    window.dispatchEvent(event);
  })()`);

/** Aide ouverte par le bouton d'installation. */
const helpDialog = (page: Page) => page.getByRole("dialog", { name: "Installer Créneausaure" });

test("Chrome et Edge: le bouton Installer ouvre la boîte du navigateur et disparaît une fois l'application installée", async ({
  page,
}) => {
  await unlock(page);
  await expectDecrypted(page);
  const install = page.getByRole("button", { name: INSTALL });
  // Sans l'événement, l'application est déjà installée (ou pas installable): l'aide.
  await expect(install).toHaveAttribute("aria-expanded", "false");
  await offerInstall(page);
  await expect(install).not.toHaveAttribute("aria-expanded");
  await install.click();
  expect(await page.evaluate("window.prompts")).toBe(1);
  await expect(helpDialog(page)).toHaveCount(0);
  // Une boîte par événement: refusée, le bouton rend l'aide jusqu'à ce que le navigateur
  // la repropose.
  await expect(install).toHaveAttribute("aria-expanded", "false");
  await offerInstall(page);
  await expect(install).not.toHaveAttribute("aria-expanded");
  await page.evaluate(`window.dispatchEvent(new Event("appinstalled"))`);
  await expect(install).toHaveCount(0);
  await offerInstall(page);
  await expect(install).toHaveCount(0);
});

test("Chrome sans la boîte du navigateur: l'aide dit comment installer et désinstaller", async ({
  page,
}) => {
  await unlock(page);
  await expectDecrypted(page);
  await page.getByRole("button", { name: INSTALL }).click();
  const help = helpDialog(page);
  await expect(help).toBeVisible();
  await expect(help).toContainText("Installer la page en tant qu'appli");
  await expect(help).toContainText("menu à trois points de sa fenêtre");
  await expect(help).toContainText("Désinstaller Créneausaure, puis Supprimer");
});

test("Chrome et Edge: l'événement reçu sur l'écran de mot de passe donne le bouton après déchiffrement", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(passwordField(page)).toBeVisible();
  await offerInstall(page);
  // Capté en tête du gabarit: la boîte du navigateur ne s'affiche pas d'elle-même.
  expect(await page.evaluate("window.creneausaureInstall.defaultPrevented")).toBe(true);
  await passwordField(page).fill(TEST_ENV.STATICRYPT_PASSWORD);
  await page.getByRole("button", { name: "Entrer" }).click();
  await expectDecrypted(page);
  const install = page.getByRole("button", { name: INSTALL });
  await expect(install).not.toHaveAttribute("aria-expanded");
  await install.click();
  expect(await page.evaluate("window.prompts")).toBe(1);
  // Boîte refusée: le bouton rend l'aide.
  await expect(install).toHaveAttribute("aria-expanded", "false");
});

test("application ouverte en mode autonome: aucune incitation à installer", async ({ page }) => {
  // Chromium n'émule pas display-mode: la media query de l'application installée répond oui.
  await page.addInitScript(`(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const list = real(query);
      return query.includes("display-mode: standalone")
        ? Object.defineProperty(list, "matches", { value: true })
        : list;
    };
  })()`);
  await unlock(page);
  await expectDecrypted(page);
  expect(await page.evaluate(`matchMedia("(display-mode: standalone)").matches`)).toBe(true);
  await offerInstall(page);
  await expect(page.getByRole("button", { name: "Réglages" })).toBeVisible();
  await expect(page.getByRole("button", { name: INSTALL })).toHaveCount(0);
});

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";

const FORMATS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 320, height: 568 },
];

/** Aide de chaque navigateur et un mot de ses étapes pour installer puis désinstaller. */
const BROWSERS = [
  { name: "Safari", wide: MAC_SAFARI, narrow: IPHONE },
  { name: "Chrome", wide: undefined, narrow: ANDROID_CHROME },
] as const;
const STEPS: Record<string, [string, string]> = {
  [IPHONE]: ["Sur l'écran d'accueil", "Supprimer le signet"],
  [MAC_SAFARI]: ["Ajouter au Dock", "Corbeille"],
  [ANDROID_CHROME]: ["Ajouter à l'écran d'accueil", "Restez appuyé"],
  chrome: ["Installer la page en tant qu'appli", "Désinstaller Créneausaure"],
};

for (const browserCase of BROWSERS) {
  for (const viewport of FORMATS) {
    for (const theme of ["light", "dark"]) {
      const format = `${viewport.width}x${viewport.height}`;
      const userAgent = viewport.width >= 1024 ? browserCase.wide : browserCase.narrow;
      test(`${browserCase.name} ${format} ${theme}: l'aide d'installation tient dans l'écran, en-tête sur sa ligne`, async ({
        browser,
      }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        const context = await browser.newContext({
          viewport,
          userAgent,
          baseURL: testInfo.project.use.baseURL,
          locale: "fr-FR",
          timezoneId: "Europe/Paris",
        });
        const page = await context.newPage();
        await page.addInitScript(
          (value) => localStorage.setItem("creneausaure.theme", value),
          theme,
        );
        await unlock(page);
        await expectDecrypted(page);
        const install = page.getByRole("button", { name: INSTALL });
        await expect(install).toBeVisible();
        const header = page.locator("header");
        // Le bouton reste sur la première ligne de l'en-tête, à gauche des réglages.
        const settingsBox = (await page.getByRole("button", { name: "Réglages" }).boundingBox())!;
        const installBox = (await install.boundingBox())!;
        expect(Math.abs(installBox.y - settingsBox.y)).toBeLessThan(1);
        expect(installBox.x + installBox.width).toBeLessThan(settingsBox.x);
        expect(await header.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        );
        expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(viewport.width);

        await install.click();
        const help = helpDialog(page);
        await expect(help).toBeVisible();
        for (const step of STEPS[userAgent ?? "chrome"]!) await expect(help).toContainText(step);
        const box = (await help.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(8);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 8);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        await settled(page);
        await page.screenshot({
          path: testInfo.outputPath(`aide-${browserCase.name}-${format}-${theme}.png`),
        });
        // Échap la ferme et rend le focus au bouton.
        await page.keyboard.press("Escape");
        await expect(help).toBeHidden();
        await expect(install).toBeFocused();
        await context.close();
      });
    }
  }
}
