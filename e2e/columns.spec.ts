import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration, mercredi 9 décembre à 09:30: Réseaux avancés (cyber, 08:00-10:00) et
// Algorithmique avancée (dev, 09:00-10:30) sont en cours côte à côte, avec leur ombre.
const NOW = "2026-12-09T09:30:00+01:00";
const CURRENT = ["Cyber, Réseaux avancés", "Dev, Algorithmique avancée"];
/** Vide visible exigé entre l'ombre d'une carte et la colonne voisine (#60). */
const MIN_GAP = 4;

// Exigence transverse de M4: quatre formats, clair et sombre, en vues jour et semaine.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Painted {
  name: string;
  column: number;
  card: Rect;
  /** Carte et ombre portée */
  shadow: Rect;
  /** Anneau de focus, lu sur la carte qui a le focus clavier */
  ring: Rect;
  /** Zone que l'anneau ne doit pas dépasser: intersection des ancêtres qui rognent */
  clip: Rect;
  /** Toutes les colonnes de cartes, mesurées après le défilement dû au focus */
  columns: Rect[];
}

/** Colonnes de cartes de la page: Cyber et Dev en vue jour, deux par jour en vue semaine. */
const columns = (page: Page) => page.locator("main ol");

/** Donne le focus clavier à la carte puis mesure ce qu'elle peint, ombre et anneau compris. */
async function paint(page: Page, column: number, card: number): Promise<Painted> {
  const button = columns(page).nth(column).locator("li > button").nth(card);
  await button.focus();
  // Une touche sans effet: le focus posé par script devient un focus clavier (:focus-visible).
  await page.keyboard.press("Shift");
  return button.evaluate((el, columnIndex) => {
    const view = el.ownerDocument.defaultView!;
    const style = view.getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const card = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
    // Tailwind compose plusieurs ombres, transparentes sauf la franche: on garde l'étendue de toutes.
    const shadow = { ...card };
    for (const [, x, y, blur, spread] of style.boxShadow.matchAll(
      /(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g,
    )) {
      const reach = Number(blur) + Number(spread);
      shadow.left = Math.min(shadow.left, card.left + Number(x) - reach);
      shadow.right = Math.max(shadow.right, card.right + Number(x) + reach);
      shadow.top = Math.min(shadow.top, card.top + Number(y) - reach);
      shadow.bottom = Math.max(shadow.bottom, card.bottom + Number(y) + reach);
    }
    const ringWidth =
      style.outlineStyle === "none"
        ? 0
        : parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const ring = {
      left: card.left - ringWidth,
      right: card.right + ringWidth,
      top: card.top - ringWidth,
      bottom: card.bottom + ringWidth,
    };
    const clip = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    const root = el.ownerDocument.documentElement;
    for (let node = el.parentElement; node && node !== root; node = node.parentElement) {
      const { overflowX, overflowY } = view.getComputedStyle(node);
      const r = node.getBoundingClientRect();
      // Un conteneur qui défile rogne à sa zone de défilement, un conteneur coupé à sa boîte.
      const scrollsX = overflowX === "auto" || overflowX === "scroll";
      const scrollsY = overflowY === "auto" || overflowY === "scroll";
      if (overflowX !== "visible") {
        const left = r.left + node.clientLeft - (scrollsX ? node.scrollLeft : 0);
        clip.left = Math.max(clip.left, left);
        clip.right = Math.min(clip.right, left + (scrollsX ? node.scrollWidth : node.clientWidth));
      }
      if (overflowY !== "visible") {
        const top = r.top + node.clientTop - (scrollsY ? node.scrollTop : 0);
        clip.top = Math.max(clip.top, top);
        clip.bottom = Math.min(
          clip.bottom,
          top + (scrollsY ? node.scrollHeight : node.clientHeight),
        );
      }
    }
    const columns = [...el.closest("main")!.querySelectorAll("ol")].map((list) => {
      const r = list.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    });
    return {
      columns,
      name: el.getAttribute("aria-label") ?? "",
      column: columnIndex,
      card,
      shadow,
      ring,
      clip,
    };
  }, column);
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      // Les formats sont posés ici: un seul projet suffit.
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.clock.setFixedTime(new Date(NOW));
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: ombres et anneaux de focus restent hors des colonnes voisines`, async ({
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

          // Les deux cours en cours portent l'ombre franche de 3 px.
          for (const name of CURRENT) {
            await expect(
              page.getByRole("button", { name: new RegExp(`^${name}`) }).first(),
            ).toHaveCSS("box-shadow", /(^|, )rgb\(\d+, \d+, \d+\) 3px 3px 0px 0px$/);
          }

          const count = await columns(page).count();
          expect(count).toBe(view === "day" ? 2 : 12);
          const painted: Painted[] = [];
          for (let column = 0; column < count; column++) {
            const cards = await columns(page).nth(column).locator("li > button").count();
            for (let card = 0; card < cards; card++) painted.push(await paint(page, column, card));
          }
          expect(painted.filter((p) => p.shadow.right > p.card.right)).toHaveLength(2);

          for (const p of painted) {
            // Anneau plein de 3 px décalé de 2 px, entier, jamais rogné par un conteneur
            expect(p.ring.left, p.name).toBe(p.card.left - 5);
            expect(p.ring.left, p.name).toBeGreaterThanOrEqual(p.clip.left);
            expect(p.ring.right, p.name).toBeLessThanOrEqual(p.clip.right);
            // Une carte collée au bord droit de la dernière colonne garderait aussi son anneau entier.
            expect(p.columns.at(-1)!.right + 5, p.name).toBeLessThanOrEqual(p.clip.right);
            expect(p.ring.top, p.name).toBeGreaterThanOrEqual(p.clip.top);
            expect(p.ring.bottom, p.name).toBeLessThanOrEqual(p.clip.bottom);
            for (const [i, col] of p.columns.entries()) {
              if (i === p.column) continue;
              // Ni l'anneau ni l'ombre n'atteignent une autre colonne, sous-colonne ou jour: une
              // carte voisine au même moment garde au moins 4 px de vide après l'ombre.
              const apart =
                col.left >= p.card.right ? col.left - p.shadow.right : p.shadow.left - col.right;
              expect(apart, `${p.name}, colonne ${i}`).toBeGreaterThanOrEqual(MIN_GAP);
              expect(
                p.ring.right <= col.left || p.ring.left >= col.right,
                `${p.name}, anneau, colonne ${i}`,
              ).toBe(true);
            }
          }
          // La page ne défile pas à l'horizontale; seule la grille de la semaine le peut.
          const overflow = await page
            .locator("html")
            .evaluate((root) => root.scrollWidth - root.clientWidth);
          expect(overflow).toBe(0);
        });
      }
    });
  }
}
