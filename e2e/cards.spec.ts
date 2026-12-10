import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, jeudi 10 décembre à 11:00: Cryptographie (10:00-12:00) et Analyse de malware
// (TP, 10:30-12:00) sont parallèles et en cours, QCM Bases de données (examen, dev) dure
// 45 minutes et Point tutorat (cyber, 16:30-17:00) 30 minutes.
const NOW = "2026-12-10T11:00:00+01:00";
const PARALLEL = [
  "Cyber, Cryptographie",
  "Cyber, TP, Analyse de malware",
  "Cyber, Analyse de malware",
];
const SHORT = "Cyber, Point tutorat";

// Exigence transverse de M4, plus 320 px, largeur minimale de la page (#90).
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
  "mobile étroit": { width: 320, height: 568 },
};

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Line extends Rect {
  text: string;
}

interface Card {
  name: string;
  /** Intérieur de la carte, contour ôté */
  inner: Rect;
  vertical: boolean;
  title: Line & { overflows: boolean };
  time: Line | null;
  room: Line | null;
}

/** Cartes de cours de la page: titre (gras, tronqué), horaires et salle, et leurs boîtes. */
function readCards(page: Page): Promise<Card[]> {
  return page.locator("main li > button").evaluateAll((buttons) =>
    buttons
      .filter((b) => !b.closest("[aria-hidden='true'], [inert]"))
      .filter((b) => !b.getAttribute("aria-label")!.endsWith("toute la journée"))
      .map((button) => {
        const style = (el: typeof button) => button.ownerDocument.defaultView!.getComputedStyle(el);
        const box = button.getBoundingClientRect();
        const rect = (el: typeof button): Line => {
          const r = el.getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            text: el.textContent!,
          };
        };
        const spans = [...button.querySelectorAll("span")].filter(
          (s) => style(s).visibility !== "hidden",
        );
        const title = spans.find(
          (s) => s.matches(".font-bold") && /\b(line-clamp-[12]|truncate)\b/.test(s.className),
        )!;
        const time = spans.find((s) => /^\d\d:\d\d( -\s\d\d:\d\d)?$/.test(s.textContent!)) ?? null;
        const room =
          spans.find((s) => s.matches(".font-mono") || s.textContent === "Distanciel") ?? null;
        return {
          name: button.getAttribute("aria-label")!,
          inner: {
            left: box.left + button.clientLeft,
            right: box.left + button.clientLeft + button.clientWidth,
            top: box.top + button.clientTop,
            bottom: box.top + button.clientTop + button.clientHeight,
          },
          vertical: style(title).writingMode === "vertical-rl",
          title: {
            ...rect(title),
            // Tronqué avec points de suspension, jamais débordant ni tranché.
            overflows:
              style(title).writingMode === "vertical-rl"
                ? false
                : title.scrollHeight > title.clientHeight + 1 &&
                  !/line-clamp/.test(title.className),
          },
          time: time && rect(time),
          room: room && rect(room),
        };
      }),
  );
}

const inside = (line: Rect, box: Rect) =>
  line.left >= box.left - 0.5 &&
  line.right <= box.right + 0.5 &&
  line.top >= box.top - 0.5 &&
  line.bottom <= box.bottom + 0.5;

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`cartes, ${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.clock.setFixedTime(new Date(NOW));
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: titre puis horaires toujours lisibles, la salle s'efface la première`, async ({
          page,
        }) => {
          await page.addInitScript(
            ([key, value]) => localStorage.setItem(key, value),
            [VIEW_KEY, view],
          );
          await unlock(page);
          await expect(passwordField(page)).toHaveCount(0);
          await expect(page.getByRole("main").getByRole("button").first()).toBeVisible();
          await settled(page);

          const cards = await readCards(page);
          expect(cards.length).toBeGreaterThan(view === "day" ? 5 : 25);
          for (const card of cards) {
            // Le titre d'abord: présent, entier dans la carte, tronqué par points de suspension.
            expect(card.title.text.length, card.name).toBeGreaterThan(0);
            expect(inside(card.title, card.inner), `${card.name}: titre`).toBe(true);
            expect(card.title.overflows, `${card.name}: titre`).toBe(false);
            // Puis les horaires, toujours là, entiers, et repris du nom accessible.
            expect(card.time, `${card.name}: horaires`).not.toBeNull();
            const time = card.time!;
            expect(inside(time, card.inner), `${card.name}: horaires ${time.text}`).toBe(true);
            const [start, end] = time.text.split(/ -\s/);
            expect(card.name).toContain(end ? `${start} - ${end}` : `, ${start} - `);
            // Le titre avant les horaires: au-dessus, à gauche sur la même ligne, ou à droite
            // en colonnes verticales.
            if (card.vertical) {
              expect(
                time.right <= card.title.left + 0.5 || time.top >= card.title.bottom - 0.5,
                card.name,
              ).toBe(true);
            } else {
              expect(
                time.top >= card.title.bottom - 0.5 || time.left >= card.title.right - 0.5,
                card.name,
              ).toBe(true);
            }
            // La salle enfin: entière dans la carte, ou rejetée hors d'elle, jamais tranchée.
            if (card.room) {
              const shown = inside(card.room, card.inner);
              expect(shown || card.room.left >= card.inner.right, `${card.name}: salle`).toBe(true);
              if (shown) expect(card.room.top, card.name).toBeGreaterThanOrEqual(time.bottom - 0.5);
            }
          }

          // Cours parallèles: titre et horaires sur chacun des deux.
          const parallel = cards.filter((c) => PARALLEL.some((name) => c.name.startsWith(name)));
          expect(parallel).toHaveLength(2);
          if (view === "week") {
            // Voies étroites de la semaine: à la verticale dès que la voie fait moins que la plage.
            for (const card of parallel) expect(card.vertical, card.name).toBe(true);
          }

          // Cours de 30 minutes: titre et horaires sur la même ligne.
          const short = cards.find((c) => c.name.startsWith(SHORT))!;
          expect(short.vertical).toBe(false);
          const middle = (r: Rect) => (r.top + r.bottom) / 2;
          expect(Math.abs(middle(short.time!) - middle(short.title))).toBeLessThanOrEqual(2);
          expect(short.room).toBeNull();

          const overflow = await page
            .locator("html")
            .evaluate((root) => root.scrollWidth - root.clientWidth);
          expect(overflow).toBe(0);
        });
      }
    });
  }
}
