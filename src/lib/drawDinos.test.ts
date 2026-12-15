import { describe, expect, it } from "vitest";
import {
  type Place,
  type Random,
  SPECIES,
  type Species,
  assignSpecies,
  dinoDraw,
  drawDinos,
  facingSeed,
  isMirrored,
  isPlusSlot,
  type ScreenDinos,
  placeDinos,
  SCATTER_SHARE,
  twinFloor,
  type ScreenSlots,
  scatterSpecies,
  separatePairs,
  withoutPlus,
} from "./drawDinos.ts";

/** Aléa déterministe (LCG), pour rejouer des tirages variés. */
function seeded(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

function counts(drawn: readonly Species[]): number[] {
  return SPECIES.map((species) => drawn.filter((d) => d === species).length);
}

describe("drawDinos", () => {
  it("tire sept espèces différentes, Créneausaure compris", () => {
    expect(SPECIES).toHaveLength(7);
    expect(SPECIES).toContain("creneausaure");
    expect([...drawDinos(7, seeded(1))].sort()).toEqual([...SPECIES].sort());
  });

  it.each([0, 1, 2, 3, 5, 7])("ne tire aucun doublon pour %i emplacements", (n) => {
    for (let seed = 0; seed < 200; seed++) {
      const drawn = drawDinos(n, seeded(seed));
      expect(drawn).toHaveLength(n);
      expect(new Set(drawn).size).toBe(n);
    }
  });

  it.each([8, 13, 14, 15, 30])(
    "tire une espèce au plus ceil(n/7) fois pour %i emplacements",
    (n) => {
      for (let seed = 0; seed < 200; seed++) {
        const drawn = drawDinos(n, seeded(seed));
        expect(drawn).toHaveLength(n);
        expect(Math.max(...counts(drawn))).toBeLessThanOrEqual(Math.ceil(n / 7));
      }
    },
  );

  it("suit l'aléa injecté", () => {
    expect(drawDinos(7, () => 0)).toEqual([
      "trex",
      "triceratops",
      "stegosaurus",
      "brachiosaurus",
      "pterodactyl",
      "eggBaby",
      "creneausaure",
    ]);
    expect(drawDinos(7, seeded(4))).toEqual(drawDinos(7, seeded(4)));
    expect(drawDinos(7, seeded(4))).not.toEqual(drawDinos(7, seeded(5)));
  });

  it("garde les espèces déjà posées quand des emplacements s'ajoutent", () => {
    const draw = dinoDraw(seeded(9));
    const places = Array.from({ length: 12 }, (_, i): Place => ({ x: i % 5, y: (i * 0.37) % 1 }));
    const all = assignSpecies(draw, places);
    expect(assignSpecies(draw, places.slice(0, 3))).toEqual(all.slice(0, 3));
    expect(assignSpecies(draw, places.slice(0, 9))).toEqual(all.slice(0, 9));
  });

  it("revoit les places demandées sans toucher à celles d'avant ni d'après", () => {
    const draw = dinoDraw(seeded(11));
    const places = Array.from({ length: 20 }, (_, i): Place => ({ x: i % 4, y: (i * 0.29) % 1 }));
    const greedy = assignSpecies(draw, places);
    const refined = assignSpecies(draw, places, [3, 15]);
    expect(refined.slice(0, 3)).toEqual(greedy.slice(0, 3));
    expect(assignSpecies(draw, places.slice(0, 15), [3, 15])).toEqual(refined.slice(0, 15));
    expect(new Set(refined).size).toBe(7);
  });

  it("refait le tirage à une nouvelle ouverture", () => {
    let random = 0.1;
    const next = () => (random = (random + 0.37) % 1);
    expect(dinoDraw(next)).not.toEqual(dinoDraw(next));
  });

  it("utilise les sept espèces et éloigne les doublons sur une semaine chargée", () => {
    // Cinq jours de cinq places à des hauteurs variées, comme une vue semaine bien remplie.
    let total = 0;
    for (let seed = 0; seed < 200; seed++) {
      const random = seeded(seed);
      const places = Array.from({ length: 25 }, (_, i): Place => ({
        x: Math.floor(i / 5) + 0.25 + random() / 2,
        y: ((i % 5) + random()) / 5,
      }));
      const drawn = assignSpecies(dinoDraw(random), places, [0, places.length]);
      expect(new Set(drawn).size).toBe(7);
      expect(Math.max(...counts(drawn))).toBeLessThanOrEqual(Math.ceil(25 / 7) + 1);
      let nearest = Infinity;
      for (let a = 0; a < places.length; a++) {
        for (let b = a + 1; b < places.length; b++) {
          if (drawn[a] !== drawn[b]) continue;
          const { x, y } = places[a]!;
          nearest = Math.min(nearest, Math.hypot(x - places[b]!.x, (y - places[b]!.y) * 2));
        }
      }
      // Deux dinos d'une même espèce restent à plus d'une largeur de jour l'un de l'autre
      // (0.76 au pire en reprenant l'ordre tiré en boucle, 0.90 sans revoir les places).
      expect(nearest).toBeGreaterThan(1);
      total += nearest;
    }
    expect(total / 200).toBeGreaterThan(1.25);
  });
});

/** Jours affichés: autant de pastilles que demandé, réparties sur l'axe, et des places libres. */
function days(...pills: number[]) {
  const spread = (n: number, day: number) =>
    Array.from({ length: n }, (_, i) => ({
      key: `pill:${day}:${i}`,
      x: 0.5,
      y: (i + 1) / (n + 1),
    }));
  return pills.map((n, day) => ({
    pills: spread(n, day),
    spots: [] as (Place & { key: string })[],
    cards: [] as (Place & { key: string })[],
  }));
}

/** Dinos hors du détail et de la mémoire, qui compte ses deux emplacements. */
const withoutDetail = (placed: ScreenDinos) => ({
  ...placed,
  detail: undefined,
  detailRoom: undefined,
  assigned: undefined,
});

describe("placeDinos", () => {
  const day = {
    header: true,
    stale: false,
    margins: false,
    columns: true,
    days: days(2),
    now: true,
    empty: false,
    detail: false,
  };

  it("pose sept dinos différents sur la vue jour mobile", () => {
    const placed = placeDinos(dinoDraw(seeded(2)), {
      ...day,
      days: [{ pills: days(2)[0]!.pills, spots: [{ key: "s", x: 0.25, y: 0.8 }], cards: [] }],
    });
    const all = [
      placed.header,
      ...placed.columns!,
      ...placed.pills.flat(),
      ...placed.spots.flat(),
      placed.now,
    ];
    expect(all).toHaveLength(7);
    expect(new Set(all).size).toBe(7);
  });

  it("pose les marges avant les colonnes et les places libres après les pastilles", () => {
    const draw = SPECIES;
    const placed = placeDinos(draw, {
      ...day,
      header: false,
      margins: true,
      days: [
        {
          pills: [{ key: "p", x: 0.5, y: 0.3 }],
          spots: [{ key: "s", x: 0.75, y: 0.6 }],
          cards: [],
        },
      ],
      now: false,
    });
    expect(placed.margins).toEqual(SPECIES.slice(0, 2));
    expect(placed.columns).toEqual(SPECIES.slice(2, 4));
    expect(placed.pills).toEqual([[SPECIES[4]]]);
    expect(placed.spots).toEqual([[SPECIES[5]]]);
  });

  it("pose le dino du titre du jour après les colonnes, sans doublon avec elles (#157)", () => {
    const placed = placeDinos(SPECIES, { ...day, now: false, heads: ["2026-12-09"] });
    expect(placed.heads).toEqual([SPECIES[3]]);
    expect(placed.classHeads).toBeUndefined();
    expect(new Set([placed.header, ...placed.columns!, ...placed.heads!]).size).toBe(4);
  });

  it("donne aux deux classes la tête de chaque jour de la semaine, filtre ou non (#157)", () => {
    const dates = ["2026-12-07", "2026-12-08", "2026-12-09"];
    const week = {
      ...day,
      header: false,
      columns: false,
      now: false,
      days: days(0, 0, 0),
      heads: dates,
      classHeads: true,
    };
    const placed = placeDinos(SPECIES, week);
    expect(placed.heads).toHaveLength(3);
    expect(placed.classHeads).toHaveLength(3);
    // Le nom d'un jour et ses deux classes se suivent: trois espèces différentes par jour.
    for (const [i, pair] of placed.classHeads!.entries()) {
      expect(new Set([placed.heads![i], ...pair]).size).toBe(3);
    }
    // Les neuf dinos sont tirés d'une même table, clé par jour (D055)
    expect([...placed.assigned.keys()]).toEqual([
      "head:2026-12-07",
      "class:2026-12-07:0",
      "class:2026-12-07:1",
      "head:2026-12-08",
      "class:2026-12-08:0",
      "class:2026-12-08:1",
      "head:2026-12-09",
      "class:2026-12-09:0",
      "class:2026-12-09:1",
    ]);
  });

  it("une tête de jour déjà posée garde son espèce quand la semaine change autour d'elle", () => {
    const week = (dates: string[]) => ({
      ...day,
      header: false,
      columns: false,
      now: false,
      days: days(...dates.map(() => 0)),
      heads: dates,
      classHeads: true,
    });
    const first = placeDinos(SPECIES, week(["2026-12-07", "2026-12-08"]));
    const second = placeDinos(SPECIES, week(["2026-12-08", "2026-12-09"]), first.assigned);
    expect(second.heads![0]).toBe(first.heads![1]);
    expect(second.classHeads![0]).toEqual(first.classHeads![1]);
  });

  it("garde l'en-tête et les colonnes quand le jour ou la vue change", () => {
    const draw = dinoDraw(seeded(3));
    const today = placeDinos(draw, day);
    const otherDay = placeDinos(draw, { ...day, days: days(3), now: false });
    const week = placeDinos(draw, { ...day, columns: false, days: days(1, 0, 2), now: false });
    expect(otherDay.header).toBe(today.header);
    expect(otherDay.columns).toEqual(today.columns);
    expect(otherDay.pills[0]!.slice(0, 2)).toEqual(today.pills[0]);
    expect(week.header).toBe(today.header);
    expect(week.columns).toBeUndefined();
    expect(week.pills.map((pills) => pills.length)).toEqual([1, 0, 2]);
  });

  it("n'en change aucun à l'ouverture du détail, qui reçoit deux dinos", () => {
    const draw = dinoDraw(seeded(6));
    const closed = placeDinos(draw, day);
    const open = placeDinos(draw, { ...day, detail: true });
    expect(withoutDetail(open)).toEqual(withoutDetail(closed));
    expect(open.detail).toBeDefined();
    expect(open.detailRoom).toBeDefined();
    expect(open.detailRoom).not.toBe(open.detail);
  });

  it("ne pose rien sur un emplacement absent", () => {
    const placed = placeDinos(dinoDraw(seeded(7)), {
      header: false,
      stale: false,
      margins: false,
      columns: false,
      days: [],
      now: false,
      empty: false,
      detail: false,
    });
    expect(placed).toEqual({
      pills: [],
      spots: [],
      cards: {},
      assigned: new Map(),
      dropped: new Set(),
    });
  });

  it("pose les dinos des cartes sans toucher aux emplacements fixes ni au détail", () => {
    const draw = dinoDraw(seeded(12));
    const bare = placeDinos(draw, { ...day, detail: true });
    const cards = [
      { key: "a", x: 0.25, y: 0.2 },
      { key: "b", x: 0.75, y: 0.5 },
    ];
    const withDays = day.days.map((d) => ({ ...d, cards }));
    const closed = placeDinos(draw, { ...day, days: withDays });
    const open = placeDinos(draw, { ...day, days: withDays, detail: true });
    expect(Object.keys(closed.cards)).toEqual(["a", "b"]);
    expect(closed.header).toBe(bare.header);
    expect(closed.columns).toEqual(bare.columns);
    // Ouvrir le détail ne change ni les cartes ni le reste.
    expect(withoutDetail(open)).toEqual(withoutDetail(closed));
    // Cartes absentes (sans place mesurée): aucun dino tiré pour elles.
    expect(placeDinos(draw, day).cards).toEqual({});
  });

  it("éloigne les doublons des cartes de leur jumeau au-delà de sept dinos", () => {
    const draw = dinoDraw(seeded(13));
    const cards = Array.from({ length: 6 }, (_, i) => ({
      key: `c${i}`,
      x: i % 2 ? 0.75 : 0.25,
      y: 0.1 + i * 0.15,
    }));
    const placed = placeDinos(draw, { ...day, days: day.days.map((d) => ({ ...d, cards })) });
    const all = [
      placed.header,
      ...(placed.columns ?? []),
      ...placed.pills.flat(),
      ...placed.spots.flat(),
      placed.now,
      ...Object.values(placed.cards),
    ];
    expect(new Set(all).size).toBe(7);
  });

  it("pose le grand dino de l'état vide, différent de l'en-tête et des colonnes", () => {
    const draw = dinoDraw(seeded(8));
    const busy = placeDinos(draw, day);
    const empty = placeDinos(draw, { ...day, days: [], now: false, empty: true });
    expect(empty.header).toBe(busy.header);
    expect(empty.columns).toEqual(busy.columns);
    expect(empty.empty).toBeDefined();
    expect([empty.header, ...empty.columns!]).not.toContain(empty.empty);
    expect(busy.empty).toBeUndefined();
  });

  it("garde le dino du bandeau périmé quand le jour, la vue ou le détail change", () => {
    const draw = dinoDraw(seeded(9));
    const stale = { ...day, stale: true };
    const today = placeDinos(draw, stale);
    const others = [
      placeDinos(draw, { ...stale, days: days(3), now: false }),
      placeDinos(draw, { ...stale, columns: false, days: days(1, 0, 2), now: false }),
      placeDinos(draw, { ...stale, detail: true }),
    ];
    expect(today.stale).toBeDefined();
    for (const other of others) expect(other.stale).toBe(today.stale);
    const all = [today.header, today.stale, ...today.columns!, ...today.pills.flat(), today.now];
    expect(new Set(all).size).toBe(all.length);
    expect(placeDinos(draw, day).stale).toBeUndefined();
  });
});

describe("placeDinos avec mémoire (D055)", () => {
  const cards = (...keys: string[]) =>
    keys.map((key, i) => ({ key, x: 0.1 + (i % 2) * 0.5, y: 0.1 + i * 0.07 }));
  const withCards = (list: ReturnType<typeof cards>, detail = false) => ({
    header: true,
    stale: false,
    margins: false,
    columns: true,
    days: [{ pills: days(2)[0]!.pills, spots: [], cards: list }],
    now: true,
    empty: false,
    detail,
  });

  it("garde l'espèce de chaque emplacement quand d'autres apparaissent ou disparaissent", () => {
    for (let seed = 0; seed < 40; seed++) {
      const draw = dinoDraw(seeded(seed));
      const first = placeDinos(draw, withCards(cards("a", "b", "c", "d", "e", "f", "g", "h")));
      // Des cartes disparaissent, d'autres apparaissent, le détail s'ouvre.
      const next = placeDinos(
        draw,
        withCards(cards("a", "c", "e", "x", "y", "z"), true),
        first.assigned,
      );
      for (const [key, species] of next.assigned) {
        if (first.assigned.has(key))
          expect(species, `${key}, tirage ${seed}`).toBe(first.assigned.get(key));
      }
      // Les emplacements revenus retrouvent leur espèce.
      const back = placeDinos(
        draw,
        withCards(cards("a", "b", "c", "d", "e", "f", "g", "h")),
        new Map([...first.assigned, ...next.assigned]),
      );
      expect(back).toEqual(first);
    }
  });

  it("tire un nouvel emplacement seul, sans rien déplacer, avec une espèce encore absente", () => {
    const draw = dinoDraw(seeded(4));
    const slots = (list: ReturnType<typeof cards>) => ({
      ...withCards(list),
      header: false,
      columns: false,
      now: false,
      days: [{ pills: [], spots: [], cards: list }],
    });
    const before = placeDinos(draw, slots(cards("a", "b", "c", "d")));
    const after = placeDinos(draw, slots(cards("a", "b", "c", "d", "n")), before.assigned);
    for (const key of ["a", "b", "c", "d"]) expect(after.cards[key]).toBe(before.cards[key]);
    // Quatre dinos affichés: le cinquième prend une espèce absente de l'écran.
    expect(new Set(Object.values(after.cards)).size).toBe(5);
  });

  it("sans mémoire, redessine tout comme avant", () => {
    const draw = dinoDraw(seeded(5));
    const slots = withCards(cards("a", "b", "c", "d", "e", "f"));
    expect(placeDinos(draw, slots, new Map())).toEqual(placeDinos(draw, slots));
  });
});

describe("sens des dinos", () => {
  const slots = Array.from({ length: 400 }, (_, i) => `slot-${i}`);

  it("tire une graine de 32 bits, reproductible avec un aléa fixe", () => {
    expect(facingSeed(() => 0)).toBe(0);
    expect(facingSeed(() => 0.5)).toBe(2 ** 31);
    expect(facingSeed(seeded(7))).toBe(facingSeed(seeded(7)));
    expect(facingSeed(() => 0.999999999)).toBeLessThan(2 ** 32);
  });

  it("garde le sens d'un emplacement pour une graine, quel que soit le nombre d'appels", () => {
    const seed = facingSeed(seeded(3));
    for (const slot of slots) expect(isMirrored(seed, slot)).toBe(isMirrored(seed, slot));
  });

  it("retourne environ la moitié des emplacements d'une même ouverture", () => {
    const mirrored = slots.filter((slot) => isMirrored(facingSeed(seeded(11)), slot));
    expect(mirrored.length).toBeGreaterThan(160);
    expect(mirrored.length).toBeLessThan(240);
  });

  it("retourne environ la moitié des ouvertures pour un même emplacement", () => {
    const random = seeded(5);
    const seeds = Array.from({ length: 400 }, () => facingSeed(random));
    for (const slot of ["header", "now", "spot-3"]) {
      const mirrored = seeds.filter((seed) => isMirrored(seed, slot));
      expect(mirrored.length, slot).toBeGreaterThan(160);
      expect(mirrored.length, slot).toBeLessThan(240);
    }
  });

  it("change d'une ouverture à l'autre", () => {
    const random = seeded(9);
    const first = slots.map((slot) => isMirrored(facingSeed(random), slot));
    const second = slots.map((slot) => isMirrored(facingSeed(random), slot));
    expect(second).not.toEqual(first);
  });
});

describe("scatterSpecies (D057)", () => {
  /** Quinze places en trois rangées de cinq, une unité entre voisines. */
  const grid: Place[] = Array.from({ length: 15 }, (_, i) => ({ x: i % 5, y: Math.floor(i / 5) }));
  const none = () => SPECIES[0]!;
  const start = grid.map(none);

  function gap(species: readonly Species[]) {
    let near = Infinity;
    for (let i = 0; i < grid.length; i++) {
      for (let j = i + 1; j < grid.length; j++) {
        if (species[i] === species[j]) {
          near = Math.min(near, Math.hypot(grid[i]!.x - grid[j]!.x, grid[i]!.y - grid[j]!.y));
        }
      }
    }
    return near;
  }

  it("tient le plancher et sert les sept espèces, à chaque tirage", () => {
    for (let seed = 0; seed < 100; seed++) {
      const out = scatterSpecies(grid, start, 0, grid.length, 2, 1, seeded(seed));
      expect(out).not.toBeNull();
      expect(gap(out!)).toBeGreaterThanOrEqual(2);
      expect(new Set(out).size).toBe(7);
    }
  });

  it("donne des placements différents d'un tirage à l'autre", () => {
    const layouts = new Set(
      Array.from({ length: 30 }, (_, seed) =>
        scatterSpecies(grid, start, 0, grid.length, 2, 1, seeded(seed))!
          .map((s) => SPECIES.indexOf(s))
          .join(""),
      ),
    );
    expect(layouts.size).toBeGreaterThan(25);
  });

  it("ne touche pas aux places verrouillées d'avant", () => {
    const locked = grid.map((_, i) => SPECIES[i % 7]!);
    const out = scatterSpecies(grid, locked, 3, grid.length, 1.5, 1, seeded(5))!;
    expect(out.slice(0, 3)).toEqual(locked.slice(0, 3));
  });

  it("rend null quand aucune espèce n'est assez loin", () => {
    const stacked: Place[] = Array.from({ length: 9 }, () => ({ x: 0, y: 0 }));
    const out = scatterSpecies(stacked, stacked.map(none), 0, 9, 1, 1, seeded(1));
    expect(out).toBeNull();
  });
});

describe("placeDinos au hasard (D057)", () => {
  /** Quarante places sur cinq rangées, assez pour que les jumeaux se placent au hasard. */
  const slots: ScreenSlots = {
    header: false,
    stale: false,
    margins: false,
    columns: false,
    now: false,
    empty: false,
    detail: false,
    aspect: 2,
    days: Array.from({ length: 5 }, (_, d) => ({
      pills: [],
      cards: [],
      spots: Array.from({ length: 8 }, (_, i) => ({
        key: `spot:${d}:${i}`,
        x: 0.5,
        y: (i + 0.5) / 8,
      })),
    })),
  };

  it("garde le tirage identique pour une même graine, et en change pour une autre", () => {
    const draw = dinoDraw(seeded(2));
    const a = placeDinos(draw, slots, undefined, 7).assigned;
    expect([...placeDinos(draw, slots, undefined, 7).assigned]).toEqual([...a]);
    const b = placeDinos(draw, slots, undefined, 8).assigned;
    expect([...b]).not.toEqual([...a]);
  });

  it("ne varie pas sans graine: un tirage fixé reste le meilleur placement", () => {
    const draw = dinoDraw(seeded(3));
    expect([...placeDinos(draw, slots).assigned]).toEqual([...placeDinos(draw, slots).assigned]);
  });

  it("garde les jumeaux au-delà de la part du meilleur écart", () => {
    const draw = dinoDraw(seeded(4));
    const best = placeDinos(draw, slots).assigned;
    const at = new Map(
      slots.days.flatMap((d, x) => d.spots.map((p) => [p.key, { x: x + p.x, y: p.y }])),
    );
    const gapOf = (assigned: ReadonlyMap<string, Species>) => {
      let near = Infinity;
      const keys = [...assigned.keys()];
      for (const [i, a] of keys.entries()) {
        for (const b of keys.slice(i + 1)) {
          if (assigned.get(a) !== assigned.get(b)) continue;
          const p = at.get(a)!;
          const q = at.get(b)!;
          near = Math.min(near, Math.hypot(p.x - q.x, (p.y - q.y) * 2));
        }
      }
      return near;
    };
    for (let seed = 0; seed < 40; seed++) {
      const mixed = placeDinos(draw, slots, undefined, seed).assigned;
      expect(gapOf(mixed)).toBeGreaterThanOrEqual(gapOf(best) * SCATTER_SHARE - 1e-9);
      expect(new Set(mixed.values()).size).toBe(7);
    }
  });
});

describe("deux places d'une même bande (D060)", () => {
  /** Écran dense: deux jours de huit places en colonne, dont deux couples serrés. */
  const column = (n: number, withPairs: boolean): ScreenSlots["days"][number] => ({
    pills: [],
    spots: Array.from({ length: n }, (_, i) => ({
      key: `spot:${i}`,
      x: 0.5,
      y: (i + 1) / (n + 1),
      ...(withPairs && i % 2 === 0 ? { with: `spot:${i + 1}` } : {}),
    })),
    cards: [],
  });
  const screen = (days: number): ScreenSlots => ({
    header: false,
    stale: false,
    margins: false,
    columns: false,
    days: Array.from({ length: days }, () => column(12, true)),
    aspect: 2,
    now: false,
    empty: false,
    detail: false,
  });

  it("n'a jamais la même espèce sur les deux places d'une bande, à chaque tirage", () => {
    for (let seed = 0; seed < 100; seed++) {
      const placed = placeDinos(dinoDraw(seeded(seed)), screen(5), new Map(), seed);
      for (const spots of placed.spots) {
        for (let i = 0; i < spots.length; i += 2) expect(spots[i]).not.toBe(spots[i + 1]);
      }
    }
  });

  it("sépare aussi deux places mémorisées avec la même espèce, en changeant une seule", () => {
    const draw = dinoDraw(seeded(3));
    const known = new Map<string, Species>([
      ["spot:0", "trex"],
      ["spot:1", "trex"],
    ]);
    const placed = placeDinos(draw, screen(1), known, 5);
    expect(placed.spots[0]![0]).not.toBe(placed.spots[0]![1]);
    expect(placed.assigned.get("spot:0")).toBe(placed.spots[0]![0]);
  });

  it("separatePairs rend l'espèce du second différente de celle du premier", () => {
    const places: Place[] = [
      { x: 0, y: 0 },
      { x: 0, y: 0.1 },
      { x: 1, y: 1 },
    ];
    const species: Species[] = ["trex", "trex", "stegosaurus"];
    separatePairs(species, places, ["a", "b", "c"], ["b", undefined, undefined], 1, [...SPECIES]);
    expect(species[0]).toBe("trex");
    expect(species[1]).not.toBe("trex");
    expect(species[2]).toBe("stegosaurus");
  });
});

describe("Dino+ (D062)", () => {
  const screen: ScreenSlots = {
    header: true,
    stale: true,
    margins: true,
    columns: true,
    heads: ["2026-12-09"],
    classHeads: false,
    days: [
      {
        pills: [{ key: "pill:a", x: 0.5, y: 0.3 }],
        spots: [
          { key: "spot:a", x: 0.5, y: 0.5 },
          { key: "spot:b", x: 0.5, y: 0.6, with: "spot:a" },
        ],
        cards: [{ key: "2026-12-09/cyber/x", x: 0.2, y: 0.4 }],
      },
    ],
    now: true,
    empty: true,
    detail: true,
  };

  it("ne garde que l'en-tête, le bandeau, l'état vide, les têtes, le détail, les pastilles et les cartes", () => {
    const kept = withoutPlus(screen);
    expect(kept).toMatchObject({
      header: true,
      stale: true,
      empty: true,
      columns: true,
      detail: true,
    });
    expect(kept.margins || kept.now).toBe(false);
    expect(kept.heads).toEqual(["2026-12-09"]);
    expect(kept.days[0]!.spots).toEqual([]);
    expect(kept.days[0]!.pills).toEqual(screen.days[0]!.pills);
    expect(kept.days[0]!.cards).toEqual(screen.days[0]!.cards);
    const placed = placeDinos(SPECIES, kept);
    expect([...placed.assigned.keys()].sort()).toEqual([
      "2026-12-09/cyber/x",
      "column-0",
      "column-1",
      "detail",
      "detail-room",
      "empty",
      "head:2026-12-09",
      "header",
      "pill:a",
      "stale",
    ]);
  });

  it("garde les têtes de jours et de classes de la vue semaine", () => {
    const week = { ...screen, columns: false, classHeads: true };
    const kept = withoutPlus(week);
    expect(kept.heads).toEqual(week.heads);
    expect(kept.classHeads).toBe(true);
    const placed = placeDinos(SPECIES, kept);
    expect([...placed.assigned.keys()].filter((key) => /^(head|class):/.test(key)).sort()).toEqual([
      "class:2026-12-09:0",
      "class:2026-12-09:1",
      "head:2026-12-09",
    ]);
  });

  it("garde l'espèce de tout emplacement qui reste quand Dino+ revient (D055)", () => {
    const off = placeDinos(dinoDraw(seeded(4)), withoutPlus(screen), new Map(), 9);
    const on = placeDinos(dinoDraw(seeded(4)), screen, off.assigned, 9);
    for (const [key, species] of off.assigned) expect(on.assigned.get(key)).toBe(species);
    expect(on.assigned.size).toBeGreaterThan(off.assigned.size);
  });

  it("range les emplacements par leur clé", () => {
    for (const slot of ["margin-0", "spot:d:both:x", "now"]) expect(isPlusSlot(slot)).toBe(true);
    for (const slot of ["detail", "room", "head:2026-12-09", "class-cyber", "class-dev:2026-12-09"])
      expect(isPlusSlot(slot)).toBe(false);
    for (const slot of [
      "title",
      "header",
      "stale",
      "empty",
      "pill:d:480",
      "2026-12-09/cyber/x",
      undefined,
    ])
      expect(isPlusSlot(slot)).toBe(false);
  });
});

describe("places latérales d'une bande (D065)", () => {
  /** Deux jours de places ordinaires, et une bande à deux places latérales au milieu de chacun. */
  const screen = (n: number, diagonal?: number, detail = false): ScreenSlots => ({
    header: false,
    stale: false,
    margins: false,
    columns: false,
    days: Array.from({ length: 2 }, (_, day) => ({
      pills: [],
      spots: [
        ...Array.from({ length: n }, (_, i) => ({
          key: `spot:${day}:${i}`,
          x: 0.5,
          y: (i + 1) / (n + 2),
        })),
        { key: `side:${day}`, x: 0.15, y: 0.5, with: `side:${day}#1`, late: true },
        { key: `side:${day}#1`, x: 0.85, y: 0.5, with: `side:${day}`, late: true },
      ],
      cards: [],
    })),
    aspect: 2,
    diagonal,
    now: false,
    empty: false,
    detail,
  });
  const ordinary = (slots: ScreenSlots) => ({
    ...slots,
    days: slots.days.map((day) => ({ ...day, spots: day.spots.filter((spot) => !spot.late) })),
  });

  it("garde le tirage de l'écran sans elles: les autres dinos ne bougent pas", () => {
    for (let seed = 0; seed < 30; seed++) {
      const draw = dinoDraw(seeded(seed));
      const slots = screen(14, 6);
      const withSides = placeDinos(draw, slots, new Map(), seed);
      const without = placeDinos(draw, ordinary(slots), new Map(), seed);
      for (const [key, kind] of without.assigned) expect(withSides.assigned.get(key)).toBe(kind);
    }
  });

  it("pose deux espèces différentes sans diagonale connue, à chaque tirage", () => {
    for (let seed = 0; seed < 50; seed++) {
      const placed = placeDinos(dinoDraw(seeded(seed)), screen(14), new Map(), seed);
      for (const [left, right] of placed.spots.map((spots) => spots.slice(-2))) {
        expect(left).toBeDefined();
        expect(right).toBeDefined();
        expect(left).not.toBe(right);
      }
    }
  });

  it("tient le plancher des jumeaux, ou laisse la place sans dino", () => {
    let dropped = 0;
    let kept = 0;
    for (let seed = 0; seed < 100; seed++) {
      const slots = screen(14, 3 + (seed % 5));
      const placed = placeDinos(dinoDraw(seeded(seed)), slots, new Map(), seed);
      const floor = twinFloor(slots.diagonal, placed.assigned.size);
      for (const [day, spots] of slots.days.entries()) {
        for (const spot of spots.spots.filter((s) => s.late)) {
          const kind = placed.assigned.get(spot.key);
          if (kind === undefined) {
            dropped++;
            continue;
          }
          kept++;
          // Aucun jumeau plus près que le plancher, comptés avec les dinos des autres jours.
          for (const [other, otherSlots] of slots.days.entries()) {
            for (const twin of otherSlots.spots) {
              if (twin.key === spot.key || placed.assigned.get(twin.key) !== kind) continue;
              const apart = Math.hypot(
                day + spot.x - (other + twin.x),
                (spot.y - twin.y) * (slots.aspect ?? 2),
              );
              expect(apart).toBeGreaterThanOrEqual(floor);
            }
          }
        }
      }
    }
    // Les deux cas se produisent: le plancher n'est ni toujours tenu ni toujours rompu.
    expect(dropped).toBeGreaterThan(0);
    expect(kept).toBeGreaterThan(0);
  });

  it("n'en pose qu'un quand l'autre ne trouve pas d'espèce assez loin", () => {
    // Plancher plus large que l'écran: aucune espèce déjà posée n'est assez loin.
    const placed = placeDinos(dinoDraw(seeded(4)), screen(20, 40), new Map(), 4);
    expect(placed.assigned.has("side:0")).toBe(false);
    expect(placed.assigned.has("side:0#1")).toBe(false);
    expect(placed.spots[0]!.length).toBe(20);
  });

  it("ne prend jamais l'espèce du dino du détail", () => {
    for (let seed = 0; seed < 50; seed++) {
      const placed = placeDinos(dinoDraw(seeded(seed)), screen(14), new Map(), seed);
      const open = placeDinos(dinoDraw(seeded(seed)), screen(14, undefined, true), new Map(), seed);
      expect(placed.detail).toBeUndefined();
      for (const key of ["side:0", "side:0#1", "side:1", "side:1#1"]) {
        const kind = open.assigned.get(key);
        if (kind !== undefined) expect([open.detail, open.detailRoom]).not.toContain(kind);
      }
    }
  });

  it("garde l'espèce d'une place latérale mémorisée, même sous un plancher qu'elle ne tient plus", () => {
    const slots = screen(14, 40);
    const known = new Map<string, Species>([
      ["side:0", "trex"],
      ["side:0#1", "stegosaurus"],
    ]);
    const placed = placeDinos(dinoDraw(seeded(2)), slots, known, 2);
    expect(placed.assigned.get("side:0")).toBe("trex");
    expect(placed.assigned.get("side:0#1")).toBe("stegosaurus");
  });

  it("retient les places laissées sans dino: elles le restent même quand le plancher cède", () => {
    const draw = dinoDraw(seeded(4));
    const tight = placeDinos(draw, screen(20, 40), new Map(), 4);
    expect([...tight.dropped].sort()).toEqual(["side:0", "side:0#1", "side:1", "side:1#1"]);
    // Sans diagonale, le plancher ne retient plus rien; les places retenues restent sans dino.
    const open = placeDinos(draw, screen(20), tight.assigned, 4, tight.dropped);
    for (const key of tight.dropped) expect(open.assigned.has(key)).toBe(false);
    expect(open.spots[0]!.length).toBe(20);
    // Elles n'ont pas besoin d'être retenues pour apparaître quand rien ne les en empêche.
    expect(placeDinos(draw, screen(20), tight.assigned, 4).assigned.has("side:0")).toBe(true);
  });

  it("twinFloor: un huitième de la diagonale jusqu'à trente dinos, un seizième au-delà, avec la marge", () => {
    expect(twinFloor(undefined, 10)).toBe(0);
    expect(twinFloor(8, 30)).toBeCloseTo(1.3);
    expect(twinFloor(8, 31)).toBeCloseTo(0.65);
  });
});
