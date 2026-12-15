import { describe, expect, it } from "vitest";
import screens from "./demoScreens.json";
import {
  type Random,
  SPECIES,
  type ScreenSlots,
  dinoDraw,
  facingSeed,
  isMirrored,
  placeDinos,
  screenSeed,
  seededRandom,
} from "./drawDinos.ts";

// Emplacements réels de la démonstration (relevés dans la page): vue semaine à 1440x900 et à
// 1024x768 (`weekMedium`), vue jour à 390x844, avec la clé de chaque place, hors places latérales des bandes (D065): tirées à la fin sous le plancher des jumeaux, leur espèce n'est pas uniforme, et `drawDinos.test.ts` les couvre. Le tirage d'une ouverture est celui d'App: un ordre des
// espèces et une graine tirés à l'ouverture, la graine de l'axe mêlée à ce que l'écran montre.
describe("répartition des espèces d'une ouverture (D056)", () => {
  const week = screens.week as ScreenSlots;
  const weeks = [
    ["1440x900", week],
    ["1024x768", screens.weekMedium as ScreenSlots],
  ] as const;
  const day = screens.day as ScreenSlots;

  /** Une ouverture: l'écran `name` posé avec une graine et un ordre tirés de `random`. */
  function open(slots: ScreenSlots, name: string, random: Random) {
    const draw = dinoDraw(random);
    return placeDinos(draw, slots, undefined, screenSeed(facingSeed(random), name)).assigned;
  }

  /** Part des ouvertures où chaque espèce sort, pour chaque emplacement. */
  function shares(slots: ScreenSlots, openings: number) {
    const random = seededRandom(2026);
    const seen = new Map<string, number[]>();
    for (let i = 0; i < openings; i++) {
      for (const [key, species] of open(slots, "screen", random)) {
        const row = seen.get(key) ?? SPECIES.map(() => 0);
        row[SPECIES.indexOf(species)]!++;
        seen.set(key, row);
      }
    }
    return [...seen].map(([key, row]) => ({ key, shares: row.map((n) => n / openings) }));
  }

  it("donne à chaque emplacement de la vue jour chaque espèce à peu près une fois sur sept", () => {
    const rows = shares(day, 7000);
    expect(rows).toHaveLength(19);
    for (const { key, shares } of rows) {
      for (const share of shares) {
        expect(share, key).toBeGreaterThan(0.1);
        expect(share, key).toBeLessThan(0.185);
      }
    }
  });

  describe.each(weeks)("vue semaine à %s", (_format, screen) => {
    const size = screen.days.reduce(
      (n, d) => n + d.pills.length + d.spots.length + d.cards.length,
      0,
    );

    it(
      "donne à chaque emplacement chaque espèce à peu près une fois sur sept",
      { timeout: 60_000 },
      () => {
        // 1400 ouvertures: la pose de 72 emplacements prend quelques millisecondes.
        const rows = shares(screen, 1400);
        expect(rows).toHaveLength(size);
        for (const { key, shares } of rows) {
          for (const share of shares) {
            expect(share, key).toBeGreaterThan(0.1);
            expect(share, key).toBeLessThan(0.185);
          }
        }
      },
    );

    it("ne fige aucun couple d'emplacements sur la même espèce (D057)", { timeout: 60_000 }, () => {
      const random = seededRandom(2026);
      const openings = 1400;
      const together = new Map<string, number>();
      let keys: string[] = [];
      for (let i = 0; i < openings; i++) {
        const assigned = open(screen, "screen", random);
        keys = [...assigned.keys()];
        for (const [a, ka] of keys.entries()) {
          for (const kb of keys.slice(a + 1)) {
            if (assigned.get(ka) !== assigned.get(kb)) continue;
            together.set(`${ka} ${kb}`, (together.get(`${ka} ${kb}`) ?? 0) + 1);
          }
        }
      }
      // Avant D057: 336 couples sur 2556 (1440x900) partageaient toujours leur espèce, les
      // autres jamais.
      const shares = [...together.values()].map((n) => n / openings);
      expect(Math.max(...shares)).toBeLessThan(0.3);
      // Presque tout couple se retrouve au moins une fois: seuls les voisins n'ont jamais la même.
      expect(together.size).toBeGreaterThan(0.9 * ((keys.length * (keys.length - 1)) / 2));
    });

    it("se pose en un temps comparable à une boucle de référence fixe", () => {
      // Un temps absolu dépend de la charge de la machine (e2e en parallèle, CI): le tirage est
      // comparé à une boucle de référence de même nature (hasard, tables, tris), mesures
      // entrelacées, en médiane. Un tirage quadratique dépasse nettement 1,5.
      const random = seededRandom(5);
      const reference = () => {
        const rand = seededRandom(11);
        const table = new Map<number, number>();
        let sum = 0;
        for (let i = 0; i < 2400; i++) {
          const items = Array.from({ length: 24 }, () => ({ key: Math.floor(rand() * 90) }));
          items.sort((a, b) => a.key - b.key);
          for (const item of items) {
            table.set(item.key, (table.get(item.key) ?? 0) + 1);
            sum += item.key;
          }
        }
        return sum + table.size;
      };
      const time = (run: () => unknown) => {
        const start = performance.now();
        run();
        return performance.now() - start;
      };
      const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!;
      for (let i = 0; i < 5; i++) {
        open(screen, "screen", random);
        reference();
      }
      const placing: number[] = [];
      const fixed: number[] = [];
      for (let i = 0; i < 40; i++) {
        placing.push(time(() => open(screen, "screen", random)));
        fixed.push(time(reference));
      }
      const ratio = median(placing) / median(fixed);
      expect(ratio).toBeLessThan(1.5);
    });
  });

  it("ne donne pas la même espèce au matin de quatre jours de la vue jour", () => {
    // La même vue jour, un autre jour: mêmes places, clés d'une autre date, autre écran.
    const onDay = (date: string): ScreenSlots =>
      JSON.parse(JSON.stringify(day).replaceAll("2026-12-09", date));
    const days = ["2026-12-07", "2026-12-08", "2026-12-10", "2026-12-11"];
    const random = seededRandom(8);
    let together = 0;
    const openings = 700;
    for (let i = 0; i < openings; i++) {
      const draw = dinoDraw(random);
      const opening = facingSeed(random);
      const mornings = days.map((date) => {
        const placed = placeDinos(draw, onDay(date), undefined, screenSeed(opening, `day ${date}`));
        return placed.assigned.get(`spot:${date}:1:debut`);
      });
      if (new Set(mornings).size === 1) together++;
    }
    // Quatre matins de la même espèce: une fois sur 343 au hasard, à chaque ouverture avant D056.
    expect(together / openings).toBeLessThan(0.05);
  });

  it("garde l'espèce de l'en-tête, des colonnes et des marges quel que soit l'écran", () => {
    const random = seededRandom(4);
    const draw = dinoDraw(random);
    const opening = facingSeed(random);
    const fixed = (name: string) => {
      const placed = placeDinos(draw, day, undefined, screenSeed(opening, name));
      return [placed.header, placed.columns, placed.margins];
    };
    expect(fixed("day lundi")).toEqual(fixed("day jeudi"));
    expect(fixed("day lundi")).toEqual([
      placeDinos(draw, day).header,
      placeDinos(draw, day).columns,
      placeDinos(draw, day).margins,
    ]);
  });

  it("garde la mémoire des espèces posées quand l'écran varie", () => {
    const random = seededRandom(6);
    const draw = dinoDraw(random);
    const variation = screenSeed(facingSeed(random), "week");
    const first = placeDinos(draw, week, undefined, variation).assigned;
    const known = new Map([...first].filter((_, i) => i % 3 === 0));
    const again = placeDinos(draw, week, known, variation).assigned;
    for (const [key, species] of known) expect(again.get(key), key).toBe(species);
  });
});

describe("sens des dinos par emplacement (D056)", () => {
  it("retourne chaque emplacement de la démonstration entre 45 % et 55 % des ouvertures", () => {
    const keys = [screens.week, screens.day].flatMap((screen) =>
      (screen as ScreenSlots).days.flatMap((d) =>
        [...d.pills, ...d.spots, ...d.cards].map((p) => p.key),
      ),
    );
    const random = seededRandom(12);
    const seeds = Array.from({ length: 7000 }, () => facingSeed(random));
    for (const key of keys) {
      const left = seeds.filter((seed) => isMirrored(seed, key)).length / seeds.length;
      expect(left, key).toBeGreaterThan(0.45);
      expect(left, key).toBeLessThan(0.55);
    }
  });
});
