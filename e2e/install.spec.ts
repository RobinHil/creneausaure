import { readdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { expectDecrypted, unlock } from "./unlock.ts";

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
