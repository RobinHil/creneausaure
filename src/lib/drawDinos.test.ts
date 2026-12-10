import { describe, expect, it } from "vitest";
import {
  type Random,
  SPECIES,
  type Species,
  dinoDraw,
  drawDinos,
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

  it("donne la même espèce à chaque emplacement d'une même ouverture", () => {
    const draw = dinoDraw(seeded(9));
    const first = draw(3);
    expect(draw(12).slice(0, 3)).toEqual(first);
    expect(draw(2)).toEqual(first.slice(0, 2));
  });

  it("refait le tirage à une nouvelle ouverture", () => {
    let random = 0.1;
    const next = () => (random = (random + 0.37) % 1);
    expect(dinoDraw(next)(7)).not.toEqual(dinoDraw(next)(7));
  });
});

describe("placeDinos", () => {
  const day = {
    header: true,
    stale: false,
    columns: true,
    pills: [2],
    now: true,
    empty: false,
    detail: false,
  };

  it("pose sept dinos différents sur la vue jour mobile", () => {
    const placed = placeDinos(dinoDraw(seeded(2)), { ...day, detail: true });
    const all = [
      placed.header,
      ...placed.columns!,
      ...placed.pills.flat(),
      placed.now,
      placed.detail,
    ];
    expect(all).toHaveLength(7);
    expect(new Set(all).size).toBe(7);
  });

  it("garde l'en-tête et les colonnes quand le jour ou la vue change", () => {
    const draw = dinoDraw(seeded(3));
    const today = placeDinos(draw, day);
    const otherDay = placeDinos(draw, { ...day, pills: [3], now: false });
    const week = placeDinos(draw, { ...day, columns: false, pills: [1, 0, 2], now: false });
    expect(otherDay.header).toBe(today.header);
    expect(otherDay.columns).toEqual(today.columns);
    expect(otherDay.pills[0]!.slice(0, 2)).toEqual(today.pills[0]);
    expect(week.header).toBe(today.header);
    expect(week.columns).toBeUndefined();
    expect(week.pills.map((pills) => pills.length)).toEqual([1, 0, 2]);
  });

  it("n'en change aucun à l'ouverture du détail", () => {
    const draw = dinoDraw(seeded(6));
    const closed = placeDinos(draw, day);
    const open = placeDinos(draw, { ...day, detail: true });
    expect({ ...open, detail: undefined }).toEqual({ ...closed, detail: undefined });
    expect(open.detail).toBeDefined();
  });

  it("ne pose rien sur un emplacement absent", () => {
    const placed = placeDinos(dinoDraw(seeded(7)), {
      header: false,
      stale: false,
      columns: false,
      pills: [],
      now: false,
      empty: false,
      detail: false,
    });
    expect(placed).toEqual({ pills: [] });
  });

  it("pose le grand dino de l'état vide, différent de l'en-tête et des colonnes", () => {
    const draw = dinoDraw(seeded(8));
    const busy = placeDinos(draw, day);
    const empty = placeDinos(draw, { ...day, pills: [0], now: false, empty: true });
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
      placeDinos(draw, { ...stale, pills: [3], now: false }),
      placeDinos(draw, { ...stale, columns: false, pills: [1, 0, 2], now: false }),
      placeDinos(draw, { ...stale, detail: true }),
    ];
    expect(today.stale).toBeDefined();
    for (const other of others) expect(other.stale).toBe(today.stale);
    const all = [today.header, today.stale, ...today.columns!, ...today.pills.flat(), today.now];
    expect(new Set(all).size).toBe(all.length);
    expect(placeDinos(draw, day).stale).toBeUndefined();
  });
});
