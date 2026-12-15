import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDecrypted, isWide, settled, unlock } from "./unlock.ts";

// Les deux dinos d'une bande libre commune, au-dessus et en dessous de sa pastille ou à ses
// côtés selon la place (#177, D064).

const views = (page: Page) => page.getByRole("group", { name: "Vue" });
const bandLists = (page: Page) => page.getByRole("list", { name: "Créneaux libres communs" });

/** Formats de l'issue: téléphones, paysage, tablette, portable et grand écran. */
const FORMATS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;

/** Dossier où ranger une capture de chaque bande mesurée, pour la relire à l'oeil. */
const SHOTS = process.env.SIDE_DINOS_SHOTS;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Measured {
  band: Box;
  pill: Box;
  /** Dinos de places libres dont le milieu tombe dans la bande, de gauche à droite et de haut en bas */
  dinos: (Box & { espece: string; humeur: string; size: number })[];
  /** Cartes de cours du jour, que rien ne doit toucher */
  cards: Box[];
  /** Bord droit de la page moins sa largeur visible: rien ne déborde */
  overflow: number;
}

/** La bande d'une heure de la démonstration (mardi 8 décembre, 12:00 - 13:00) et ses dinos. */
function measure(band: Locator): Promise<Measured> {
  return band.evaluate((li) => {
    const doc = li.ownerDocument;
    const box = (rect: Box): Box => ({
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    });
    const rect = li.getBoundingClientRect();
    const pill = li.querySelector("span[aria-hidden='true'].rounded-full:not([data-measure] *)")!;
    const dinos = [...doc.querySelectorAll('svg[data-emplacement^="spot:"]')]
      .flatMap((svg) => {
        const own = svg.getBoundingClientRect();
        const x = own.left + own.width / 2;
        const y = own.top + own.height / 2;
        if (own.width === 0 || x < rect.left || x > rect.right) return [];
        if (y < rect.top || y > rect.bottom) return [];
        return [
          {
            ...box(own),
            espece: svg.getAttribute("data-espece")!,
            humeur: svg.getAttribute("data-humeur")!,
            size: own.width,
          },
        ];
      })
      .sort((a, b) => a.left - b.left || a.top - b.top);
    // Cartes du jour (ou de la colonne de la bande): les boutons de cours de la zone des colonnes.
    const section = li.closest("section") ?? doc.body;
    const cards = [...section.querySelectorAll("main ol > li button")]
      .map((card) => box(card.getBoundingClientRect()))
      .filter((card) => card.right > card.left);
    return {
      band: box(rect),
      pill: box(pill.getBoundingClientRect()),
      dinos,
      cards,
      overflow: doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
    };
  });
}

/** Hauteur d'une place verticale d'avant: la part de la bande que laissent la pastille et ses 8 px d'air. */
const beforeSize = (bandHeight: number, max: number) => {
  const part = Math.floor((bandHeight - 2 * (12 + 8)) / 2);
  return part < 12 ? 0 : Math.min(Math.max(0.8 * part, Math.min(part, 12)), max);
};

/** Taille du plus petit dino d'une paire: celle d'une place de 24 px (`PAIR_SPOT_HEIGHT`, D060). */
const PAIR_DINO = 0.8 * 24;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test("une bande d'une heure porte un dino de chaque côté de sa pastille, nettement plus grands qu'avant, aux onze formats, en clair et en sombre (#177)", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  test.setTimeout(240_000);
  // Mardi 8 décembre de la démonstration: 12:00 - 13:00 libre pour les deux classes.
  await page.clock.setFixedTime(new Date("2026-12-08T10:00:00+01:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  const seen = new Set<string>();
  /** Bandes où la paire latérale tient, et dinos latéraux posés, par vue. */
  const feasible = { Jour: 0, Semaine: 0 };
  const sides = { Jour: 0, Semaine: 0 };
  for (const viewport of FORMATS) {
    await page.setViewportSize(viewport);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const view of ["Jour", "Semaine"] as const) {
        await views(page).getByRole("button", { name: view }).click();
        await settled(page);
        const where = `${viewport.width}x${viewport.height} ${scheme} ${view}`;
        const band = bandLists(page)
          .getByRole("listitem")
          .filter({ hasText: "12:00 - 13:00" })
          .first();
        await band.scrollIntoViewIfNeeded();
        // La mesure de la bande, de sa pastille puis des dinos suit le redimensionnement: attendre
        // que la lecture se stabilise.
        let last = "";
        let now: Measured | undefined;
        await expect
          .poll(
            async () => {
              now = await measure(band);
              const text = JSON.stringify(now);
              const stable = text === last;
              last = text;
              return stable;
            },
            { message: where },
          )
          .toBe(true);
        const { band: area, pill, dinos, cards, overflow } = now!;
        // La pastille garde sa position: au milieu de sa bande, quelle que soit la disposition.
        expect(
          Math.abs((pill.left + pill.right) / 2 - (area.left + area.right) / 2),
          where,
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs((pill.top + pill.bottom) / 2 - (area.top + area.bottom) / 2),
          where,
        ).toBeLessThanOrEqual(1);
        const max = view === "Jour" ? 140 : 96;
        const before = beforeSize(area.bottom - area.top, max);
        expect(overflow, where).toBe(0);
        // Ni vide à demi, ni trois: une paire ou rien.
        expect([0, 1, 2], where).toContain(dinos.length);
        for (const dino of dinos) {
          expect(dino.humeur, where).toBe("content");
          expect(dino.size, where).toBeGreaterThanOrEqual(12);
          expect(dino.left, where).toBeGreaterThanOrEqual(area.left);
          expect(dino.right, where).toBeLessThanOrEqual(area.right);
          expect(dino.top, where).toBeGreaterThanOrEqual(area.top - 0.5);
          expect(dino.bottom, where).toBeLessThanOrEqual(area.bottom + 0.5);
          expect(overlaps(dino, pill), where).toBe(false);
          for (const card of cards) expect(overlaps(dino, card), where).toBe(false);
        }
        const [left, right] = dinos;
        // Taille que donnerait la disposition latérale: 80 % de la hauteur de la bande, 60 % de
        // la largeur entre 8 px du bord et 8 px de la pastille, plafonnée (`dino-place`).
        const wide = (area.right - area.left - (pill.right - pill.left)) / 2 - 16;
        const sided = Math.min(0.8 * (area.bottom - area.top), 0.6 * wide, max);
        // Une paire latérale tient dans la bande, mais le plancher des jumeaux (D049) peut lui
        // retirer un dino, ou les deux: la bande n'en porte alors qu'un plutôt que de l'enfreindre.
        const fits = sided >= PAIR_DINO + 1;
        if (fits) feasible[view]++;
        for (const dino of dinos) {
          if (
            fits &&
            dino.left >= area.left &&
            (dino.right <= pill.left || dino.left >= pill.right)
          )
            sides[view]++;
        }
        if (left && right && left.right <= pill.left && right.left >= pill.right) {
          // Disposition latérale: de même taille, d'espèces différentes, centrés sur la
          // pastille, de part et d'autre, à 8 px d'elle au moins (la place, pas le dino).
          expect(sided, where).toBeGreaterThanOrEqual(PAIR_DINO - 1);
          expect(left.espece, where).not.toBe(right.espece);
          expect(Math.abs(left.size - right.size), where).toBeLessThanOrEqual(0.5);
          // Hauteur de la place arrondie au pixel entier: moins de 1,5 px d'écart.
          expect(Math.abs(left.size - sided), where).toBeLessThanOrEqual(1.5);
          const center = (pill.top + pill.bottom) / 2;
          expect(Math.abs((left.top + left.bottom) / 2 - center), where).toBeLessThanOrEqual(1);
          expect(Math.abs((right.top + right.bottom) / 2 - center), where).toBeLessThanOrEqual(1);
          expect(pill.left - left.right, where).toBeGreaterThanOrEqual(8);
          expect(right.left - pill.right, where).toBeGreaterThanOrEqual(8);
          expect(left.left - area.left, where).toBeGreaterThanOrEqual(8);
          expect(area.right - right.right, where).toBeGreaterThanOrEqual(8);
          // Symétrie: la pastille est au milieu de la bande.
          expect(
            Math.abs(left.left - area.left - (area.right - right.right)),
            where,
          ).toBeLessThanOrEqual(1);
          // Nettement plus grands qu'avant (rien quand la place verticale n'y suffisait pas).
          expect(left.size, where).toBeGreaterThan(Math.max(before * 1.2, before + 4));
          seen.add(`${view}:lateral`);
        } else {
          // Verticale ou rien: jamais plus petite que celle d'avant.
          for (const dino of dinos) expect(dino.size, where).toBeGreaterThanOrEqual(before - 0.5);
          seen.add(`${view}:${dinos.length}`);
        }
        if (SHOTS) {
          const margin = 6;
          await page.screenshot({
            path: `${SHOTS}/${viewport.width}x${viewport.height}-${scheme}-${view}.png`,
            clip: {
              x: Math.max(0, area.left - margin),
              y: Math.max(0, area.top - 40),
              width: Math.min(viewport.width, area.right - area.left + 2 * margin),
              height: Math.min(viewport.height, area.bottom - area.top + 80),
            },
          });
        }
      }
    }
  }
  // Vue jour: toujours la paire, le plancher des jumeaux (D049) y laisse la place. Vue semaine,
  // colonnes serrées (un seul format les rend assez larges): au moins un dino, au plus la paire.
  expect(feasible.Jour).toBeGreaterThan(0);
  expect(sides.Jour).toBe(2 * feasible.Jour);
  expect(feasible.Semaine).toBeGreaterThan(0);
  expect(sides.Semaine).toBeGreaterThanOrEqual(1);
  expect(sides.Semaine).toBeLessThanOrEqual(2 * feasible.Semaine);
});
