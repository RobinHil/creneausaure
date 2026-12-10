import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  VIEW_KEY,
  dayView,
  expectDecrypted,
  passwordField,
  settled,
  unlock,
  weekViewOnly,
} from "./unlock.ts";

// Démonstration: cyber est en entreprise du lundi 30 novembre 00:00 au vendredi
// 4 décembre 22:45 (#59), avec deux cours le lundi; dev garde ses cours de la semaine.
const banner = (scope: Page | Locator) =>
  scope.getByRole("button", { name: "Cyber, En entreprise, toute la journée" });
const freeBands = (page: Page) => page.getByRole("list", { name: "Créneaux libres communs" });
const box = async (locator: Locator) => (await locator.boundingBox())!;

async function openDay(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
}

async function openPreviousWeek(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-09T10:30:00+01:00"));
  await unlock(page);
  await expect(passwordField(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Semaine précédente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Semaine du 30 novembre au 4 décembre",
  );
  await settled(page);
}

test("vue jour: le bandeau remplace l'état vide en tête de la colonne cyber, sans créneau libre", async ({
  page,
}) => {
  await openDay(page, "2026-12-01T10:00:00+01:00");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("mardi 1 décembre");
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toContainText("En entreprise");
  await expect(banner(page)).toContainText("toute la journée");
  await expect(page.getByText("Rien aujourd'hui.")).toHaveCount(0);
  await expect(freeBands(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Dev" })).toContainText("Développement mobile");
  await expect(page.getByRole("region", { name: "Cyber" }).getByRole("button")).toHaveCount(0);

  // Au-dessus de l'axe, dans la largeur de la colonne cyber, cible de 44 px
  const strip = await box(banner(page));
  const cyber = await box(page.getByRole("region", { name: "Cyber" }));
  expect(strip.height).toBe(44);
  expect(strip.x).toBeCloseTo(cyber.x, 0);
  expect(strip.width).toBeCloseTo(cyber.width, 0);
  expect(strip.y + strip.height).toBeLessThan(cyber.y);
});

test("vue jour: la période et les cours de la même classe sont visibles sans se recouvrir", async ({
  page,
}) => {
  await openDay(page, "2026-11-30T14:00:00+01:00");
  const lesson = page.getByRole("button", { name: /^Cyber, Droit du numérique/ });
  await expect(banner(page)).toBeVisible();
  await expect(lesson).toBeVisible();
  const strip = await box(banner(page));
  for (const card of await page.getByRole("region", { name: "Cyber" }).getByRole("button").all()) {
    expect((await box(card)).y).toBeGreaterThan(strip.y + strip.height);
  }
});

test("le bandeau ouvre le détail avec les jours et la description, puis reprend le focus", async ({
  page,
}) => {
  await openDay(page, "2026-12-01T10:00:00+01:00");
  await banner(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "En entreprise" })).toBeVisible();
  await expect(dialog).toContainText("Du lundi 30 novembre au vendredi 4 décembre");
  await expect(dialog).toContainText("Alternance: retour à l'école le lundi 7 décembre.");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(banner(page)).toBeFocused();
});

test("vue semaine: chaque jour couvert montre le bandeau cyber, les cours dev restent à leur place", async ({
  page,
}) => {
  weekViewOnly(page);
  await openPreviousWeek(page);
  const days = ["lundi 30 novembre", "mardi 1 décembre", "mercredi 2 décembre"];
  days.push("jeudi 3 décembre", "vendredi 4 décembre");
  await expect(banner(page)).toHaveCount(5);
  await expect(freeBands(page)).toHaveCount(0);
  for (const [i, name] of days.entries()) {
    const day = page.getByRole("region", { name, exact: true });
    const cyber = await box(day.getByRole("list", { name: "Cyber" }));
    const strip = await box(page.getByRole("list", { name: `Toute la journée, ${name}` }).first());
    const own = await box(banner(page).nth(i));
    expect(strip.y + strip.height).toBeLessThan(cyber.y);
    expect(own.x).toBeCloseTo(cyber.x, 0);
    expect(own.width).toBeCloseTo(cyber.width, 0);
  }
  // Compilation, 08:00: en haut de l'axe, comme sans période
  const wednesday = page.getByRole("region", { name: "mercredi 2 décembre", exact: true });
  const compilation = await box(wednesday.getByRole("button", { name: /^Dev, Compilation/ }));
  const axis = await box(wednesday.getByRole("list", { name: "Dev" }));
  expect(compilation.y).toBeCloseTo(axis.y, 0);
});

// Exigence transverse de M4: quatre formats, clair et sombre, en vues jour et semaine.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      // Les formats sont posés ici: un seul projet suffit.
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: bandeaux entiers, lisibles et sans débordement`, async ({
          page,
        }) => {
          await page.addInitScript(
            ([key, value]) => localStorage.setItem(key, value),
            [VIEW_KEY, view],
          );
          if (view === "day") await openDay(page, "2026-12-01T10:00:00+01:00");
          else await openPreviousWeek(page);
          await settled(page);
          const strips = banner(page);
          await expect(strips).toHaveCount(view === "day" ? 1 : 5);
          for (const strip of await strips.all()) {
            await expect(strip).toHaveCSS("height", "44px");
            // Titre entier: ni rogné, ni coupé par les points de suspension
            const clipped = await strip
              .locator("span")
              .first()
              .evaluate(
                (title) =>
                  title.scrollWidth > title.clientWidth || title.scrollHeight > title.clientHeight,
              );
            expect(clipped).toBe(false);
          }
          // La page ne défile pas à l'horizontale; seule la grille de la semaine le peut.
          const overflow = await page
            .locator("html")
            .evaluate((root) => root.scrollWidth - root.clientWidth);
          expect(overflow).toBe(0);
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
            .analyze();
          expect(
            violations
              .filter((v) => v.impact === "serious" || v.impact === "critical")
              .map((v) => v.id),
          ).toEqual([]);
        });
      }
    });
  }
}
