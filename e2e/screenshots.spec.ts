import { writeFile } from "node:fs/promises";
import { test } from "@playwright/test";
import { expectDecrypted, settled, unlock } from "./unlock.ts";

// Captures de la boîte d'installation enrichie de Chrome (manifeste, public/screenshot-*.png, en
// clair) et du README (docs/screenshots, en clair et en sombre): la démonstration, fictive, un
// mercredi à 10 h. Le thème sombre est celui de l'appareil (colorScheme), comme pour un visiteur:
// le thème Système de l'application le suit. Le tirage des dinos est figé par une même graine
// pour les deux thèmes, de sorte que seul le thème change. Aucune donnée réelle d'EDT.
type Theme = "light" | "dark";
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const CAPTURES: {
  files: string[];
  viewport: { width: number; height: number };
  scale: number;
  theme: Theme;
}[] = [
  // Manifeste, desktop: vue semaine, 1440 x 900.
  { files: ["public/screenshot-wide.png"], viewport: DESKTOP, scale: 1, theme: "light" },
  // Manifeste, mobile: vue jour, 390 x 844 en densité 2, soit 780 x 1688.
  { files: ["public/screenshot-narrow.png"], viewport: MOBILE, scale: 2, theme: "light" },
  // README, mobile: vue jour, 780 x 1688, en clair puis en sombre.
  {
    files: ["docs/screenshots/vue-jour-mobile-clair.png"],
    viewport: MOBILE,
    scale: 2,
    theme: "light",
  },
  {
    files: ["docs/screenshots/vue-jour-mobile-sombre.png"],
    viewport: MOBILE,
    scale: 2,
    theme: "dark",
  },
  // README, desktop: vue semaine, 1440 x 900 en densité 2, soit 2880 x 1800, en clair puis en sombre.
  {
    files: ["docs/screenshots/vue-semaine-bureau-clair.png"],
    viewport: DESKTOP,
    scale: 2,
    theme: "light",
  },
  {
    files: ["docs/screenshots/vue-semaine-bureau-sombre.png"],
    viewport: DESKTOP,
    scale: 2,
    theme: "dark",
  },
];

// Graine du tirage des dinos (Math.random de la page), la même pour toutes les captures.
const DINO_SEED = 1;
const SEEDED_RANDOM = `(() => {
  let state = ${DINO_SEED} >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})()`;

for (const { files, viewport, scale, theme } of CAPTURES) {
  test(files.join(" + "), async ({ browser }) => {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      colorScheme: theme,
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    });
    const page = await context.newPage();
    await page.addInitScript(SEEDED_RANDOM);
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);
    // Polices chargées (chaîne évaluée dans la page: les e2e sont typés sans DOM).
    await page.evaluate(
      `Promise.all(["16px 'Bagel Fat One'", "16px 'Space Grotesk'", "700 16px 'Space Grotesk'", "16px 'Space Mono'"].map((font) => document.fonts.load(font, "Créneausaure 0123"))).then(() => document.fonts.ready).then(() => true)`,
    );
    await settled(page);
    const [first, ...copies] = files;
    const image = await page.screenshot({ path: first, animations: "disabled", caret: "hide" });
    await Promise.all(copies.map((file) => writeFile(file, image)));
    await context.close();
  });
}
