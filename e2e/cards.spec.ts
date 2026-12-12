import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, jeudi 10 décembre à 11:00: Cryptographie (10:00-12:00) et Analyse de malware
// (TP, 10:30-12:00) sont parallèles et en cours, QCM Bases de données (examen, dev) dure
// 45 minutes, Point tutorat (cyber, 16:30-17:00) 30 minutes, et Revue de code (dev,
// 15:00-15:30) 30 minutes, parallèle à Projet web (14:00-18:00).
const NOW = "2026-12-10T11:00:00+01:00";
const PARALLEL = [
  "Cyber, Cryptographie",
  "Cyber, TP, Analyse de malware",
  "Cyber, Analyse de malware",
];
const SHORT = "Cyber, Point tutorat";
const SHORT_PARALLEL = "Dev, Revue de code";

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
  /** Intérieur de la carte, contour et padding ôtés: le texte part de son début (#115). */
  content: Rect;
  title: Line & {
    overflows: boolean;
    /** Aucune césure ni coupure de mot: `hyphens: none`, mots jamais brisés. */
    unbroken: { hyphens: string; overflowWrap: string; wordBreak: string; ellipsis: boolean };
    /** Sur une ligne et tronqué, il garde au moins ses trois premières lettres. */
    threeLetters: boolean;
  };
  time: (Line & { size: number }) | null;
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
        // Boîte du texte, padding ôté: le titre serré en garde 2 px pour ses jambages.
        const rect = (el: typeof button): Line => {
          const r = el.getBoundingClientRect();
          const s = style(el);
          return {
            left: r.left,
            right: r.right,
            top: r.top + parseFloat(s.paddingTop),
            bottom: r.bottom - parseFloat(s.paddingBottom),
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
        const titleStyle = style(title);
        const vertical = titleStyle.writingMode === "vertical-rl";
        // Place du titre sur une ligne, comparée à ses trois premières lettres suivies des points
        // de suspension (2 px de plus, que Chromium demande pour ne pas lâcher la dernière).
        const width = (text: string) => {
          const probe = button.ownerDocument.createElement("span");
          probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
          for (const key of ["fontFamily", "fontSize", "fontWeight", "letterSpacing"] as const) {
            probe.style[key] = titleStyle[key];
          }
          probe.textContent = text;
          button.append(probe);
          const w = probe.getBoundingClientRect().width;
          probe.remove();
          return w;
        };
        const text = title.lastChild!.textContent!;
        const letters = [...text];
        const ellipsis = String.fromCharCode(0x2026);
        const shortest = Math.min(
          width(text),
          width(`${letters.slice(0, 3).join("").trimEnd()}${ellipsis}`) + 2,
        );
        const space = vertical ? title.clientHeight : title.clientWidth;
        const oneLine = titleStyle.whiteSpace === "nowrap";
        return {
          name: button.getAttribute("aria-label")!,
          inner: {
            left: box.left + button.clientLeft,
            right: box.left + button.clientLeft + button.clientWidth,
            top: box.top + button.clientTop,
            bottom: box.top + button.clientTop + button.clientHeight,
          },
          vertical,
          content: {
            left: box.left + button.clientLeft + parseFloat(style(button).paddingLeft),
            right:
              box.left +
              button.clientLeft +
              button.clientWidth -
              parseFloat(style(button).paddingRight),
            top: box.top + button.clientTop + parseFloat(style(button).paddingTop),
            bottom:
              box.top +
              button.clientTop +
              button.clientHeight -
              parseFloat(style(button).paddingBottom),
          },
          title: {
            ...rect(title),
            // Tronqué avec points de suspension, jamais débordant ni tranché.
            overflows: vertical
              ? false
              : title.scrollHeight > title.clientHeight + 1 && !/line-clamp/.test(title.className),
            unbroken: {
              hyphens: titleStyle.hyphens,
              overflowWrap: titleStyle.overflowWrap,
              wordBreak: titleStyle.wordBreak,
              ellipsis: oneLine || titleStyle.textOverflow === "ellipsis",
            },
            threeLetters: !oneLine || space >= shortest - 0.01,
          },
          time: time && { ...rect(time), size: parseFloat(style(time).fontSize) },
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
        test(`vue ${view === "day" ? "jour" : "semaine"}: titre toujours lisible, puis les horaires, la salle s'efface la première`, async ({
          page,
        }) => {
          await page.addInitScript(
            ([key, value]) => localStorage.setItem(key, value),
            [VIEW_KEY, view],
          );
          await unlock(page);
          await expect(passwordField(page)).toHaveCount(0);
          await expect(
            page.getByRole("main").getByRole("listitem").getByRole("button").first(),
          ).toBeVisible();
          await settled(page);

          const roomy = format === "large" || format === "moyen" || view === "day";
          const cards = await readCards(page);
          expect(cards.length).toBeGreaterThan(view === "day" ? 5 : 25);
          for (const card of cards) {
            // Le titre d'abord: présent, entier dans la carte, tronqué par points de suspension.
            expect(card.title.text.length, card.name).toBeGreaterThan(0);
            expect(inside(card.title, card.inner), `${card.name}: titre`).toBe(true);
            expect(card.title.overflows, `${card.name}: titre`).toBe(false);
            // Aucun mot coupé, et au moins trois lettres avant les points de suspension, sauf dans
            // une voie étroite de la vue semaine à 320x568, où une heure et demie tient en 26 px.
            expect(card.title.unbroken, `${card.name}: césure`).toEqual({
              hyphens: "none",
              overflowWrap: "normal",
              wordBreak: "normal",
              ellipsis: true,
            });
            if (roomy || format !== "mobile étroit") {
              expect(card.title.threeLetters, `${card.name}: trois lettres`).toBe(true);
            }
            // Puis les horaires, entiers et repris du nom accessible: toujours là en vue jour et
            // sur desktop; dans les voies étroites de la vue semaine choisie sur mobile, l'axe
            // entier tient dans l'écran et une carte trop petite garde son titre seul (D034).
            if (roomy) expect(card.time, `${card.name}: horaires`).not.toBeNull();
            if (!card.time) continue;
            const time = card.time;
            expect(inside(time, card.inner), `${card.name}: horaires ${time.text}`).toBe(true);
            expect(time.size, `${card.name}: horaires lisibles`).toBeGreaterThanOrEqual(10);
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

          // Texte vertical calé au début de la carte, à droite en vertical-rl et en haut, comme
          // le texte horizontal part du haut à gauche: ni centré, ni décollé (#115).
          for (const card of cards.filter((c) => c.vertical)) {
            expect(
              card.content.right - card.title.right,
              `${card.name}: à droite`,
            ).toBeLessThanOrEqual(1);
            expect(
              Math.abs(card.title.top - card.content.top),
              `${card.name}: en haut`,
            ).toBeLessThanOrEqual(1);
          }

          // Cours parallèles: titre et horaires sur chacun des deux.
          const parallel = cards.filter((c) => PARALLEL.some((name) => c.name.startsWith(name)));
          expect(parallel).toHaveLength(2);
          if (view === "week") {
            // Voies étroites de la semaine: à la verticale dès que la voie fait moins que la plage.
            for (const card of parallel) expect(card.vertical, card.name).toBe(true);
          }

          // Cours de 30 minutes, seul ou parallèle: à l'horizontale, titre et heure de début sur
          // la même ligne, ou serrés l'un sous l'autre quand la ligne n'a pas la place.
          const middle = (r: Rect) => (r.top + r.bottom) / 2;
          for (const name of [SHORT, SHORT_PARALLEL]) {
            const short = cards.find((c) => c.name.startsWith(name))!;
            expect(short.vertical, name).toBe(false);
            expect(short.room, name).toBeNull();
            if (!short.time && !roomy) continue;
            const sameLine = Math.abs(middle(short.time!) - middle(short.title)) <= 2;
            expect(sameLine || short.time!.top >= short.title.bottom - 0.5, name).toBe(true);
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
