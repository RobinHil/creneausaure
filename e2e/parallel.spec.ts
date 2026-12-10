import { expect, test, type Locator, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, jeudi 10 décembre à 11:00: Cryptographie (cyber, 10:00-12:00, Amphi 4) et
// Analyse de malware (cyber, TP, 10:30-12:00, KB-102) sont parallèles et tous deux en cours.
const NOW = "2026-12-10T11:00:00+01:00";
const FIRST = { name: /^Cyber, Cryptographie, 10:00 - 12:00, Amphi 4$/, title: "Cryptographie" };
/** La voie étroite de la vue semaine, écrite à la verticale, n'a pas de pastille TP. */
const SECOND = {
  name: {
    day: /^Cyber, TP, Analyse de malware, 10:30 - 12:00, KB-102$/,
    week: /^Cyber, Analyse de malware, 10:30 - 12:00, KB-102$/,
  },
  title: "Analyse de malware",
};
/** Écart minimal entre deux cours parallèles (#61). */
const LANE_GAP = 4;

const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

/** Colonne Cyber du jeudi: section de la vue jour, sous-colonne de la vue semaine. */
function cyberColumn(page: Page, view: "day" | "week"): Locator {
  return view === "day"
    ? page.getByRole("region", { name: "Cyber" }).getByRole("list")
    : page
        .getByRole("region", { name: "jeudi 10 décembre", exact: true })
        .getByRole("list", { name: "Cyber" });
}

/** Carte, étendue de son ombre, style de contour et boîte du titre. */
async function measure(card: Locator, title: string) {
  return card.evaluate((el, text) => {
    const style = el.ownerDocument.defaultView!.getComputedStyle(el);
    const box = el.getBoundingClientRect();
    let shadowRight = box.right;
    for (const [, x, , blur, spread] of style.boxShadow.matchAll(
      /(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g,
    )) {
      shadowRight = Math.max(shadowRight, box.right + Number(x) + Number(blur) + Number(spread));
    }
    // Titre: le texte en gras tronqué (sur une ligne, ou sur deux en vue jour).
    const titleSpan = [...el.querySelectorAll(".font-bold")].find(
      (c) => /\b(line-clamp-[12]|truncate)\b/.test(c.className) && c.textContent?.includes(text),
    )!;
    const t = titleSpan.getBoundingClientRect();
    return {
      left: box.left,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
      shadowRight,
      border: style.borderTopStyle,
      // Intérieur de la carte, contour ôté: le titre doit y tenir, tronqué par ligne entière.
      inner: {
        left: box.left + el.clientLeft,
        right: box.left + el.clientLeft + el.clientWidth,
        bottom: box.top + el.clientTop + el.clientHeight,
      },
      title: { left: t.left, right: t.right, bottom: t.bottom, width: t.width },
      titleText: titleSpan.textContent,
      titleStyle: (({ writingMode, hyphens }) => ({ writingMode, hyphens }))(
        el.ownerDocument.defaultView!.getComputedStyle(titleSpan),
      ),
      // À la verticale, la colonne de 14.4 px (interligne 1.2) laisse dépasser d'un pixel la
      // zone de contenu de la police, pas ses glyphes. À l'horizontale, un mot plus long que
      // la voie n'est pas coupé: il déborde, tronqué par des points de suspension.
      titleOverflows: (({ writingMode, textOverflow }) =>
        writingMode === "vertical-rl"
          ? titleSpan.scrollWidth > titleSpan.clientWidth + 1
          : titleSpan.scrollWidth > titleSpan.clientWidth && textOverflow !== "ellipsis")(
        el.ownerDocument.defaultView!.getComputedStyle(titleSpan),
      ),
      // Lignes de la carte tranchées par son bord: ni entières dedans, ni rejetées à droite.
      sliced: [...el.children]
        // Textes de mesure, invisibles, posés hors du flux.
        .filter((c) => el.ownerDocument.defaultView!.getComputedStyle(c).visibility !== "hidden")
        .map((c) => ({ text: c.textContent, r: c.getBoundingClientRect() }))
        .filter(({ r }) => {
          const inside =
            r.right <= box.left + el.clientLeft + el.clientWidth + 0.5 &&
            r.bottom <= box.top + el.clientTop + el.clientHeight + 0.5;
          return !inside && r.left < box.right;
        })
        .map(({ text }) => text),
    };
  }, title);
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`cours parallèles, ${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      // Les formats sont posés ici: un seul projet suffit.
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.clock.setFixedTime(new Date(NOW));
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: côte à côte, distincts, cliquables et dans l'ordre`, async ({
          page,
        }) => {
          await page.addInitScript(
            ([key, value]) => localStorage.setItem(key, value),
            [VIEW_KEY, view],
          );
          await unlock(page);
          await expect(passwordField(page)).toHaveCount(0);
          if (view === "day") {
            // La vue jour s'ouvre sur aujourd'hui.
            await expect(page.getByRole("heading", { level: 1 })).toHaveText("jeudi 10 décembre");
          }
          const column = cyberColumn(page, view);
          const first = column.getByRole("button", { name: FIRST.name });
          const second = column.getByRole("button", { name: SECOND.name[view] });
          await expect(first).toBeVisible();
          await expect(second).toBeVisible();
          await settled(page);

          const a = await measure(first, FIRST.title);
          const b = await measure(second, SECOND.title);
          const list = (await column.boundingBox())!;
          // Côte à côte dans la colonne, à au moins 4 px, l'ombre du premier sans toucher le second.
          expect(a.left).toBeGreaterThanOrEqual(list.x - 0.5);
          expect(b.right).toBeLessThanOrEqual(list.x + list.width + 0.5);
          expect(b.left - a.right).toBeGreaterThanOrEqual(LANE_GAP - 0.05);
          expect(a.shadowRight).toBeGreaterThan(a.right);
          expect(a.shadowRight).toBeLessThanOrEqual(b.left);
          expect(Math.min(a.bottom, b.bottom)).toBeGreaterThan(Math.max(a.top, b.top));
          // Le second se distingue autrement que par la couleur: contour pointillé.
          expect(a.border).toBe("solid");
          expect(b.border).toBe("dotted");
          // Titres lisibles ou tronqués par ligne entière, sans déborder de la carte.
          for (const card of [a, b]) {
            expect(card.titleOverflows).toBe(false);
            expect(card.title.left).toBeGreaterThanOrEqual(card.inner.left);
            expect(card.title.right).toBeLessThanOrEqual(card.inner.right + 0.5);
            expect(card.title.bottom).toBeLessThanOrEqual(card.inner.bottom + 0.5);
            expect(card.sliced).toEqual([]);
            if (view === "week") {
              // Voie étroite: titre entier sur une ligne verticale, jamais coupé en syllabes,
              // points de suspension au-delà de la hauteur de la carte.
              expect(card.titleStyle).toEqual({ writingMode: "vertical-rl", hyphens: "none" });
              expect(card.titleText).toBe(card === a ? FIRST.title : SECOND.title);
              expect(card.title.width).toBeLessThanOrEqual(16);
            }
          }

          // Tab: ordre de début puis de gauche à droite.
          await first.focus();
          await page.keyboard.press("Tab");
          await expect(second).toBeFocused();

          for (const [card, title] of [
            [first, FIRST.title],
            [second, SECOND.title],
          ] as const) {
            await card.click();
            const dialog = page.getByRole("dialog");
            await expect(dialog).toHaveAccessibleName(title);
            await page.keyboard.press("Escape");
            await expect(dialog).toHaveCount(0);
          }

          const overflow = await page
            .locator("html")
            .evaluate((root) => root.scrollWidth - root.clientWidth);
          expect(overflow).toBe(0);
        });
      }
    });
  }
}
