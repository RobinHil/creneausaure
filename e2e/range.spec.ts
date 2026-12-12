import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, mercredi 16 décembre: Veille CERT (cyber, 07:00-09:00) avance le début de
// l'axe à 7:00 et Nuit de l'info (dev, 21:00-01:00) le prolonge jusqu'à minuit, qu'elle
// dépasse. Le mercredi 9, axe de 8:00 à 20:00, le dernier
// créneau libre commun va de 17:30 à 20:00 (D034).
const EVENING = "2026-12-16T21:30:00+01:00";
const WEDNESDAY = "2026-12-09T10:00:00+01:00";
const NIGHT = "Dev, Nuit de l'info";
const EARLY = "Cyber, Veille CERT";

// Exigence transverse de M4.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

/** Globales de la page lues par les scripts du test (tsconfig des e2e sans DOM). */
interface PageGlobals {
  document: { querySelector: (selector: string) => unknown };
  scrollY: number;
  requestAnimationFrame: (callback: () => void) => number;
  MutationObserver: new (callback: () => void) => {
    observe: (target: unknown, options: { childList: boolean; subtree: boolean }) => void;
    disconnect: () => void;
  };
  firstPaintScroll?: number;
}

const card = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}`) });

async function open(page: Page, now: string, view: "day" | "week") {
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [VIEW_KEY, view]);
  await unlock(page);
  await expect(passwordField(page)).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("listitem").getByRole("button").first(),
  ).toBeVisible();
  await settled(page);
}

/** Bords de la carte, estompages lus dans son padding et texte visible qu'elle porte. */
function readCard(button: Locator) {
  return button.evaluate((el) => {
    const style = el.ownerDocument.defaultView!.getComputedStyle(el);
    const box = el.getBoundingClientRect();
    // Textes affichés, hors des textes de mesure invisibles.
    const texts = [...el.querySelectorAll("span")]
      .filter((span) => span.childElementCount === 0 && span.textContent!.trim() !== "")
      .filter(
        (span) => span.ownerDocument.defaultView!.getComputedStyle(span).visibility !== "hidden",
      )
      .map((span) => span.getBoundingClientRect())
      .filter((rect) => rect.height > 0);
    return {
      top: box.top,
      bottom: box.bottom,
      mask: style.maskImage,
      paddingTop: parseFloat(style.paddingTop),
      paddingBottom: parseFloat(style.paddingBottom),
      textTop: Math.min(...texts.map((rect) => rect.top)),
      textBottom: Math.max(...texts.map((rect) => rect.bottom)),
    };
  });
}

/** Haut et bas de l'axe horaire dans la fenêtre: ses lignes de début et de fin. */
function axisBounds(page: Page) {
  return page
    .getByRole("main")
    .locator("div.border-dashed")
    .evaluateAll((lines) => {
      const tops = lines.map((line) => line.getBoundingClientRect().top);
      return { top: Math.min(...tops), bottom: Math.max(...tops) };
    });
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`axe adaptatif, ${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: l'axe suit les cours, de 7:00 à 00:00, et le cours rogné à minuit s'estompe`, async ({
          page,
        }) => {
          await open(page, EVENING, view);
          const main = page.getByRole("main");
          await expect(main.getByText("7:00", { exact: true })).toHaveCount(1);
          await expect(main.getByText("6:00", { exact: true })).toHaveCount(0);
          await expect(main.getByText("00:00", { exact: true })).toHaveCount(1);
          await expect(main.getByText("24:00", { exact: true })).toHaveCount(0);
          const axis = await axisBounds(page);

          const night = await readCard(card(page, NIGHT));
          // Masque en dégradé vers le bas, jusqu'à la ligne de 00:00, 8 px sous la carte (D047),
          // sur 24 px ou le tiers de la carte.
          const fade = Math.min(24, Math.floor((night.bottom - night.top) / 3));
          expect(night.mask).toContain("linear-gradient");
          expect(night.mask).toContain(`calc(100% - ${fade}px)`);
          // Au pixel près: les boîtes sont arrondies, la ligne aussi.
          expect(Math.abs(night.bottom + 8 - axis.bottom)).toBeLessThanOrEqual(1);
          // Le texte reste au-dessus de l'estompage, où il garde son contraste.
          expect(night.paddingBottom).toBeGreaterThanOrEqual(fade);
          expect(night.textBottom).toBeLessThanOrEqual(night.bottom - fade + 0.5);

          // Le cours de 7:00 ouvre l'axe: en haut, entier, sans estompage.
          const early = await readCard(card(page, EARLY));
          expect(early.mask).toBe("none");
          expect(Math.abs(early.top - axis.top)).toBeLessThanOrEqual(1);

          // Une carte dans la plage ne porte aucun masque.
          expect((await readCard(card(page, "Dev, Projet web").first())).mask).toBe("none");
        });
      }

      test("vue jour: le dernier créneau libre s'estompe vers la fin de l'axe, 20:00, sa pastille pleine contre le cours", async ({
        page,
      }) => {
        await open(page, WEDNESDAY, "day");
        const bands = page
          .getByRole("list", { name: "Créneaux libres communs" })
          .getByRole("listitem");
        const last = bands.last();
        await expect(last).toContainText("Créneau libre commun, 17:30 - 20:00");
        const main = page.getByRole("main");
        await expect(main.getByText("20:00", { exact: true })).toHaveCount(1);
        await expect(main.getByText("21:00", { exact: true })).toHaveCount(0);
        const band = await last.evaluate((li) => {
          const decor = li.firstElementChild!;
          const pill = li.querySelector(".rounded-full")!.getBoundingClientRect();
          const box = li.getBoundingClientRect();
          return {
            mask: li.ownerDocument.defaultView!.getComputedStyle(decor).maskImage,
            pillTop: pill.top - box.top,
            pillBottom: pill.bottom - box.top,
          };
        });
        expect(band.mask).toContain("linear-gradient");
        expect(band.mask).toContain("rgba(0, 0, 0, 0) 100%");
        expect(band.pillTop).toBeGreaterThanOrEqual(0);
        expect(band.pillBottom).toBeLessThanOrEqual(48);
        // Le créneau du midi, entre deux cours, reste plein.
        const noon = await bands
          .first()
          .evaluate(
            (li) => li.ownerDocument.defaultView!.getComputedStyle(li.firstElementChild!).maskImage,
          );
        expect(noon).toBe("none");
      });

      test("vue jour: ouverte le soir, elle montre l'heure actuelle sans défilement à faire", async ({
        page,
      }) => {
        // Défilement lu à la première image peinte avec les cartes: il est déjà fait.
        await page.addInitScript(() => {
          const g = globalThis as unknown as PageGlobals;
          const record = new g.MutationObserver(() => {
            if (!g.document.querySelector("main li")) return;
            record.disconnect();
            g.requestAnimationFrame(() => (g.firstPaintScroll = g.scrollY));
          });
          record.observe(g.document, { childList: true, subtree: true });
        });
        await open(page, EVENING, "day");
        const marker = await page.getByRole("img", { name: "Il est 21:30" }).boundingBox();
        expect(marker!.y).toBeGreaterThanOrEqual(0);
        expect(marker!.y).toBeLessThanOrEqual(viewport.height);
        // Le cours du soir et ses vrais horaires sont à l'écran.
        await expect(card(page, NIGHT)).toBeInViewport();
        const scrolled = await page.evaluate(() => (globalThis as unknown as PageGlobals).scrollY);
        // Seul le paysage, où l'axe dépasse l'écran, a de quoi défiler (D034).
        if (viewport.height < viewport.width && viewport.height < 600) {
          expect(scrolled).toBeGreaterThan(0);
        } else {
          expect(scrolled).toBe(0);
        }
        expect(
          await page.evaluate(() => (globalThis as unknown as PageGlobals).firstPaintScroll),
        ).toBe(scrolled);
      });

      test("vue jour: ouverte à 7:30, l'axe avancé à 7:00 montre l'heure et le premier cours", async ({
        page,
      }) => {
        await open(page, "2026-12-16T07:30:00+01:00", "day");
        await expect(page.getByRole("img", { name: "Il est 07:30" })).toBeInViewport();
        await expect(card(page, EARLY)).toBeInViewport();
      });

      test("vue jour: rien ne défile quand l'heure actuelle est déjà à l'écran", async ({
        page,
      }) => {
        await open(page, WEDNESDAY, "day");
        await expect(page.getByRole("img", { name: "Il est 10:00" })).toBeInViewport();
        // En paysage, 3 heures après 10:00 dépassent le bas de l'écran: la page défile juste assez.
        if (viewport.height >= 768)
          expect(await page.evaluate(() => (globalThis as unknown as PageGlobals).scrollY)).toBe(0);
      });

      test("le détail d'un cours rogné donne ses vrais horaires, et son anneau de focus reste entier", async ({
        page,
      }) => {
        await open(page, EVENING, "day");
        const night = card(page, NIGHT);
        await night.focus();
        // Focus au clavier: la ligne, hors du masque, porte l'anneau.
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const keyboard = await night.evaluate((button) => {
          const view = button.ownerDocument.defaultView!;
          return {
            button: view.getComputedStyle(button).outlineStyle,
            line: view.getComputedStyle(button.parentElement!).outlineStyle,
            width: view.getComputedStyle(button.parentElement!).outlineWidth,
          };
        });
        expect(keyboard).toEqual({ button: "none", line: "solid", width: "3px" });

        await night.click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByText("Mercredi 16 décembre, 21:00 - 01:00")).toBeVisible();
      });

      test("vue jour du soir: aucune violation grave d'accessibilité", async ({ page }) => {
        await open(page, EVENING, "day");
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
          .analyze();
        expect(
          violations
            .filter((v) => v.impact === "serious" || v.impact === "critical")
            .map((v) => v.id),
        ).toEqual([]);
      });
    });
  }
}
