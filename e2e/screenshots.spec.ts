import { writeFile } from "node:fs/promises";
import { test } from "@playwright/test";
import { expectDecrypted, settled, unlock } from "./unlock.ts";

// Captures de la boîte d'installation enrichie de Chrome (manifeste, screenshots) et du
// README (docs/screenshots): la démonstration, fictive, en thème clair, un mercredi à 10 h.
// Aucune donnée réelle d'EDT.
const CAPTURES = [
  // Desktop: vue semaine, 1440 x 900.
  { files: ["public/screenshot-wide.png"], viewport: { width: 1440, height: 900 }, scale: 1 },
  // Mobile: vue jour, 390 x 844 en densité 2, soit 780 x 1688, aussi pour le README.
  {
    files: ["public/screenshot-narrow.png", "docs/screenshots/vue-jour-mobile.png"],
    viewport: { width: 390, height: 844 },
    scale: 2,
  },
  // README, desktop: vue semaine, 1440 x 900 en densité 2, soit 2880 x 1800.
  {
    files: ["docs/screenshots/vue-semaine-bureau.png"],
    viewport: { width: 1440, height: 900 },
    scale: 2,
  },
];

for (const { files, viewport, scale } of CAPTURES) {
  test(files.join(" + "), async ({ browser }) => {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      colorScheme: "light",
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    });
    const page = await context.newPage();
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
