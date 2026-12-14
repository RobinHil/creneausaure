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
  placeDinos,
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
  const spread = (n: number) =>
    Array.from({ length: n }, (_, i): Place => ({ x: 0.5, y: (i + 1) / (n + 1) }));
  return pills.map((n) => ({
    pills: spread(n),
    spots: [] as Place[],
    cards: [] as (Place & { key: string })[],
  }));
}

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
      days: [{ pills: days(2)[0]!.pills, spots: [{ x: 0.25, y: 0.8 }], cards: [] }],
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
      days: [{ pills: [{ x: 0.5, y: 0.3 }], spots: [{ x: 0.75, y: 0.6 }], cards: [] }],
      now: false,
    });
    expect(placed.margins).toEqual(SPECIES.slice(0, 2));
    expect(placed.columns).toEqual(SPECIES.slice(2, 4));
    expect(placed.pills).toEqual([[SPECIES[4]]]);
    expect(placed.spots).toEqual([[SPECIES[5]]]);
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
    expect({ ...open, detail: undefined, detailRoom: undefined }).toEqual(closed);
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
    expect(placed).toEqual({ pills: [], spots: [], cards: {} });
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
    expect({ ...open, detail: undefined, detailRoom: undefined }).toEqual(closed);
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
