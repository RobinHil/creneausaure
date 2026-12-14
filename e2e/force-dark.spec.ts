import { expect, test, type Page } from "@playwright/test";
import { expectDecrypted, unlock } from "./unlock.ts";

// Mode sombre forcé du navigateur (Brave et Chrome Android, "Auto Dark Mode for Web Contents",
// D052): Chromium repeint une page qui ne se déclare que claire. Reproduit sur ordinateur par
// la fonctionnalité WebContentsForceDark, avec un système en sombre comme sur le téléphone.
const THEME_KEY = "creneausaure.theme";
const settingsButton = (page: Page) => page.getByRole("button", { name: "Réglages" });
const settingsMenu = (page: Page) => page.getByRole("dialog", { name: "Réglages" });

test.use({
  colorScheme: "dark",
  launchOptions: {
    args: ["--enable-features=WebContentsForceDark", "--blink-settings=forceDarkModeEnabled=true"],
  },
});

const TOKENS = {
  light: { fond: "255,246,229", surface: "255,253,248" },
  dark: { fond: "10,12,38", surface: "21,24,66" },
};

/** Couleurs réellement peintes dans la zone, décodées d'une capture (les couleurs calculées ignorent le mode forcé). */
async function painted(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const shot = (await page.screenshot({ clip })).toString("base64");
  const reader = await page.context().newPage();
  const colors = await reader.evaluate(async (data) => {
    // tsconfig des e2e sans DOM: seule la forme utilisée ici est déclarée.
    const dom = globalThis as unknown as {
      Image: new () => { src: string; width: number; height: number; decode(): Promise<void> };
      OffscreenCanvas: new (
        width: number,
        height: number,
      ) => {
        getContext(kind: "2d"): {
          drawImage(image: unknown, x: number, y: number): void;
          getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray };
        };
      };
    };
    const image = new dom.Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = new dom.OffscreenCanvas(image.width, image.height).getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const found = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) {
      found.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    }
    return [...found];
  }, shot);
  await reader.close();
  return colors;
}

const luminance = (color: string) => {
  const [r, g, b] = color.split(",").map((v) => {
    const c = Number(v) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (one: string, other: string) => {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high! + 0.05) / (low! + 0.05);
};

for (const choice of ["light", "dark"] as const) {
  test(`le thème ${choice === "light" ? "Clair" : "Sombre"} garde les couleurs de ses tokens, mot de passe compris`, async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key!, value!),
      [THEME_KEY, choice],
    );
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const { fond, surface } = TOKENS[choice];
    // Écran de mot de passe: le fond de la page, dans le coin libre de l'écran.
    expect(await painted(page, { x: 0, y: 0, width: 1, height: 1 })).toEqual([fond]);
    await unlock(page);
    await expectDecrypted(page);
    // Page déchiffrée: le fond de la page, puis la surface de l'en-tête.
    await expect(page.locator("header").first()).toBeVisible();
    const header = (await page.locator("header").first().boundingBox())!;
    expect(await painted(page, { x: 1, y: header.y + 1, width: 1, height: 1 })).toEqual([surface]);
    const below = header.y + header.height + 2;
    expect(await painted(page, { x: 0, y: below, width: 1, height: 1 })).toEqual([fond]);
  });
}

for (const [choice, label] of [
  ["light", "Clair"],
  ["dark", "Sombre"],
  ["system", "Système"],
] as const) {
  test(`le menu Réglages coche une seule option, ${label}, d'une coche qui se détache à 3:1`, async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key!, value!),
      [THEME_KEY, choice],
    );
    await unlock(page);
    await expectDecrypted(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await settingsButton(page).click();
    await expect(settingsMenu(page)).toBeVisible();
    await expect(page.locator('input[type="radio"]:checked')).toHaveCount(1);
    await expect(page.getByRole("radio", { name: label })).toBeChecked();
    for (const other of ["Clair", "Sombre", "Système"].filter((name) => name !== label)) {
      await expect(page.getByRole("radio", { name: other })).not.toBeChecked();
    }
    // Coches peintes: une seule, au trait, d'au moins 3:1 sur le rond.
    const marks: string[][] = [];
    for (const name of ["Clair", "Sombre", "Système"]) {
      const radio = page.getByRole("radio", { name });
      const box = (await radio.boundingBox())!;
      // Cœur du rond (8 px), loin du contour de 2 px et de son lissage.
      marks.push(
        await painted(page, {
          x: box.x + 6,
          y: box.y + 6,
          width: box.width - 12,
          height: box.height - 12,
        }),
      );
    }
    const [chosen, ...empty] = [
      ...marks.splice(["Clair", "Sombre", "Système"].indexOf(label), 1),
      ...marks,
    ];
    expect(chosen!.length).toBeGreaterThan(1);
    for (const colors of empty) expect(colors).toHaveLength(1);
    const lums = chosen!.map(luminance);
    const ink = chosen![lums.indexOf(Math.min(...lums))]!;
    const paper = chosen![lums.indexOf(Math.max(...lums))]!;
    expect(contrast(ink, paper)).toBeGreaterThanOrEqual(3);
  });
}
