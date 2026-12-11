import { test } from "@playwright/test";
import { expectDecrypted, settled, unlock } from "./unlock.ts";

// Captures de la boîte d'installation enrichie de Chrome (manifeste, screenshots): la
// démonstration, fictive, en thème clair, un mercredi à 10 h. Aucune donnée réelle d'EDT.
const CAPTURES = [
  // Desktop: vue semaine, 1440 x 900.
  { file: "public/screenshot-wide.png", viewport: { width: 1440, height: 900 }, scale: 1 },
  // Mobile: vue jour, 390 x 844 en densité 2, soit 780 x 1688.
  { file: "public/screenshot-narrow.png", viewport: { width: 390, height: 844 }, scale: 2 },
];

for (const { file, viewport, scale } of CAPTURES) {
  test(file, async ({ browser }) => {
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
    await page.screenshot({ path: file, animations: "disabled", caret: "hide" });
    await context.close();
  });
}
