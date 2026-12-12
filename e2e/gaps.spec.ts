import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Espace vertical entre deux cartes qui se suivent, et entre une carte et une bande libre ou
// un bandeau de période (#116): le même que l'écart entre deux colonnes, 8 px, qui tient
// l'ombre de 3 px d'un cours en cours et l'anneau de focus (docs/DESIGN.md). Sur toute la
// démonstration, dont les cas limites du vendredi 18 décembre (cours de 30 minutes bout à
// bout, relevés à 26 px sur un petit axe, D034). Le placement ne dépend pas du thème.
const NOW = "2026-12-07T08:00:00+01:00";
const GAP = 8;
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile étroit": { width: 320, height: 568 },
  "mobile paysage": { width: 844, height: 390 },
};

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Measures {
  /** Espaces trop courts, décrits pour le message d'échec */
  short: string[];
  /** Paires mesurées: cartes l'une sous l'autre, carte et bande, carte et bandeau */
  pairs: number;
}

/**
 * Mesure, dans chaque jour affiché, l'espace vertical entre deux cartes d'une colonne qui
 * se suivent et se font face, entre chaque carte et chaque bande libre du jour (qui couvre
 * les deux colonnes), et entre les bandeaux de période et les cartes de l'axe. Vérifie aussi
 * que la pastille d'une bande reste entière dans sa bande et hors des cartes.
 */
function measure(page: Page, gap: number): Promise<Measures> {
  return page.locator("main").evaluate((main, gap) => {
    const short: string[] = [];
    let pairs = 0;
    const name = (el: { getAttribute(name: string): string | null; textContent: string | null }) =>
      el.getAttribute("aria-label") ?? el.textContent ?? "";
    const check = (label: string, space: number) => {
      pairs += 1;
      if (space < gap - 0.01) short.push(`${label}: ${space.toFixed(1)} px`);
    };
    const facing = (a: Rect, b: Rect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0;
    const space = (a: Rect, b: Rect) => Math.max(b.top - a.bottom, a.top - b.bottom);
    const bandLists = [...main.querySelectorAll("[aria-label='Créneaux libres communs']")];
    const days = bandLists.map((list) => list.parentElement!);
    // Un jour sans bande se mesure aussi: ses cartes ont la même grille.
    for (const ol of main.querySelectorAll("ol")) {
      const day =
        ol.closest("section[aria-label]") ?? ol.parentElement!.parentElement!.parentElement!;
      if (!days.includes(day)) days.push(day);
    }
    for (const day of days) {
      const cards = [...day.querySelectorAll("ol > li > button")];
      const rects = cards.map((card) => card.getBoundingClientRect());
      for (const [i, a] of rects.entries()) {
        for (const [j, b] of rects.entries()) {
          if (j <= i || !facing(a, b)) continue;
          if (cards[i].closest("ol") !== cards[j].closest("ol")) continue;
          check(`${name(cards[i])} / ${name(cards[j])}`, space(a, b));
        }
      }
      for (const band of day.querySelectorAll("[aria-label='Créneaux libres communs'] > li")) {
        const label = band.querySelector(".sr-only")?.textContent ?? "bande";
        const drawn = band.querySelector(":scope > [aria-hidden='true']");
        if (!drawn) continue;
        const box = drawn.getBoundingClientRect();
        for (const [i, card] of rects.entries())
          check(`${name(cards[i])} / ${label}`, space(card, box));
        const pill = band.querySelector(":scope > span:not(.sr-only):not([aria-hidden]) > span");
        if (!pill) continue;
        const p = pill.getBoundingClientRect();
        if (p.top < box.top - 0.01 || p.bottom > box.bottom + 0.01) {
          short.push(`pastille hors de sa bande, ${label}`);
        }
        for (const [i, card] of rects.entries()) {
          if (facing(card, p) && space(card, p) < 0) {
            short.push(`pastille sous ${name(cards[i])}, ${label}`);
          }
        }
      }
    }
    // Bandeaux de période au-dessus de l'axe: l'espace jusqu'à la première carte et entre eux.
    for (const row of main.querySelectorAll("ul:not([aria-label='Créneaux libres communs'])")) {
      const periods = [...row.querySelectorAll(":scope > li > button")];
      if (periods.length === 0 || row.closest("[aria-hidden='true'], [inert]")) continue;
      const rects = periods.map((p) => p.getBoundingClientRect());
      for (const [i, a] of rects.entries()) {
        for (const [j, b] of rects.entries()) {
          if (j > i && facing(a, b))
            check(`${name(periods[i])} / ${name(periods[j])}`, space(a, b));
        }
      }
      const bottom = Math.max(...rects.map((r) => r.bottom));
      for (const card of main.querySelectorAll("ol > li > button")) {
        const r = card.getBoundingClientRect();
        if (rects.some((p) => facing(p, r))) check(`période / ${name(card)}`, r.top - bottom);
      }
    }
    return { short, pairs };
  }, gap);
}

for (const [format, viewport] of Object.entries(formats)) {
  test.describe(`espace vertical entre les cartes, ${format}`, () => {
    test.beforeEach(async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.clock.setFixedTime(new Date(NOW));
    });

    for (const view of ["day", "week"] as const) {
      const unit =
        view === "day"
          ? ["Jour précédent", "Jour suivant"]
          : ["Semaine précédente", "Semaine suivante"];
      test(`vue ${view === "day" ? "jour" : "semaine"}: 8 px entre deux cartes, entre carte et bande, sur toute la fenêtre`, async ({
        page,
      }) => {
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          [VIEW_KEY, view],
        );
        await unlock(page);
        await expect(passwordField(page)).toHaveCount(0);
        const [previous, next] = unit.map((name) => page.getByRole("button", { name }).first());
        while (await previous.isEnabled()) {
          await previous.click();
          await settled(page);
        }
        let pairs = 0;
        for (;;) {
          await settled(page);
          const shown = await page.getByRole("heading", { level: 1 }).innerText();
          const found = await measure(page, GAP);
          expect(found.short, shown).toEqual([]);
          pairs += found.pairs;
          if (await next.isDisabled()) break;
          await next.click();
        }
        expect(pairs).toBeGreaterThanOrEqual(100);
      });
    }
  });
}
