import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, passwordField, settled, unlock } from "./unlock.ts";

// Aucune carte de cours n'en recouvre une autre (#61, #115), sur toute la démonstration: cours
// parallèles du jeudi 10 décembre, et cas limites du vendredi 18 décembre, quatre cours
// parallèles (cyber, 9:00-10:30), trois (dev, 9:00-11:00), cours de 30 minutes bout à bout
// (cyber, 11:00-12:30), cours de 30 minutes suivi d'un long (cyber, 14:00) et parallèle à un
// long (dev, 14:30). Sur un petit axe, une carte relevée à 26 px (D034) atteint la suivante.
// Le placement ne dépend pas du thème: seul le clair est mesuré.
// Lundi 7 décembre: la fenêtre va du lundi 30 novembre au dimanche 20 décembre.
const NOW = "2026-12-07T08:00:00+01:00";
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile étroit": { width: 320, height: 568 },
  "mobile paysage": { width: 844, height: 390 },
};

interface Card {
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Points de la carte où autre chose qu'elle est peint par-dessus (bande libre comprise) */
  covered: string[];
}

/**
 * Cartes de cours affichées, par colonne de classe (liste de la vue jour ou de la semaine).
 * Chaque carte, amenée à l'écran, est touchée en son centre et près de ses quatre coins: les
 * bandes libres, rendues touchables le temps de la mesure, ne doivent pas y être peintes
 * par-dessus. La ligne de l'heure reste intouchable: elle passe exprès sur les cartes.
 */
function readColumns(page: Page): Promise<Card[][]> {
  return page.locator("main").evaluate((main) => {
    const document = main.ownerDocument;
    const window = document.defaultView!;
    const probe = document.createElement("style");
    probe.textContent =
      "[aria-label='Créneaux libres communs'] > li, [aria-label='Créneaux libres communs'] > li * { pointer-events: auto !important; }";
    document.head.append(probe);
    const columns = [...main.querySelectorAll("ul, ol")]
      .filter((list) => !list.closest("[aria-hidden='true'], [inert]"))
      .map((list) =>
        [...list.children]
          .filter((li) => window.getComputedStyle(li).position === "absolute")
          .map((li) => li.querySelector(":scope > button"))
          .filter((button) => button !== null),
      )
      .filter((buttons) => buttons.length > 0);
    // Boîtes lues d'abord, toutes au même défilement; puis chaque carte amenée à l'écran.
    const boxes = columns.map((buttons) => buttons.map((button) => button.getBoundingClientRect()));
    const cards = columns.map((buttons, i) =>
      buttons.map((button, j) => {
        const { left, right, top, bottom } = boxes[i][j];
        button.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        const r = button.getBoundingClientRect();
        const points = [
          [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
          [r.left + 4, r.top + 4],
          [r.right - 4, r.top + 4],
          [r.left + 4, r.bottom - 4],
          [r.right - 4, r.bottom - 4],
        ];
        const covered = points
          .filter(([x, y]) => !button.contains(document.elementFromPoint(x, y)))
          .map(([x, y]) => `${Math.round(x - r.left)},${Math.round(y - r.top)}`);
        const name = button.getAttribute("aria-label")!;
        return { name, left, right, top, bottom, covered };
      }),
    );
    probe.remove();
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return cards;
  });
}

/** Paires de cartes d'une colonne qui se recouvrent, même d'une fraction de pixel. */
function overlaps(columns: Card[][]): string[] {
  const found: string[] = [];
  for (const cards of columns) {
    for (const [i, a] of cards.entries()) {
      for (const b of cards.slice(i + 1)) {
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 0 && y > 0) found.push(`${a.name} / ${b.name}: ${x.toFixed(1)} x ${y.toFixed(1)}`);
      }
    }
  }
  return found;
}

for (const [format, viewport] of Object.entries(formats)) {
  test.describe(`recouvrement des cartes, ${format}`, () => {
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
      test(`vue ${view === "day" ? "jour" : "semaine"}: aucune carte n'en couvre une autre, sur toute la fenêtre`, async ({
        page,
      }) => {
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          [VIEW_KEY, view],
        );
        await unlock(page);
        await expect(passwordField(page)).toHaveCount(0);
        const [previous, next] = unit.map((name) => page.getByRole("button", { name }).first());
        // Depuis le début de la fenêtre.
        while (await previous.isEnabled()) {
          await previous.click();
          await settled(page);
        }
        /** Cartes mesurées sur toute la fenêtre, une fois par jour ou semaine affichés */
        let measured = 0;
        let edge = false;
        for (;;) {
          await settled(page);
          const columns = await readColumns(page);
          measured += columns.flat().length;
          const shown = await page.getByRole("heading", { level: 1 }).innerText();
          expect(overlaps(columns), shown).toEqual([]);
          const covered = columns.flat().filter((c) => c.covered.length > 0);
          expect(
            covered.map((c) => `${c.name}: ${c.covered.join(" ")}`),
            shown,
          ).toEqual([]);
          // Les quatre cours parallèles du vendredi 18 décembre prennent quatre voies.
          const four = columns
            .flat()
            .filter((c) =>
              /(Durcissement Linux|Audit Active Directory|Analyse de logs|Quiz OWASP),/.test(
                c.name,
              ),
            );
          if (four.length === 4) {
            edge = true;
            expect(new Set(four.map((c) => Math.round(c.left))).size).toBe(4);
          }
          if (await next.isDisabled()) break;
          await next.click();
        }
        expect(edge, "cas limites du vendredi 18 décembre vus").toBe(true);
        expect(measured).toBeGreaterThanOrEqual(80);
      });
    }
  });
}
