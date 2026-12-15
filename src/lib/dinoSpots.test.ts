import { describe, expect, it } from "vitest";
import { type Axis, BASE_AXIS, axisHeight, coursesOn, layoutColumn } from "./dayLayout.ts";
import { cardKey } from "./cardRoom.ts";
import {
  type DinoSpot,
  MIN_SPOT_HEIGHT,
  PAIR_SPOT_HEIGHT,
  daySlots,
  dinoSpots,
} from "./dinoSpots.ts";
import { dinoPills, freeBands, pillCenter } from "./freeSlots.ts";
import { CLASSES, type Course } from "./snapshot.ts";

const DATE = "2026-12-09";

const course = (classId: Course["classId"], start: string, end: string): Course => ({
  uid: `${classId}-${start}`,
  classId,
  title: "Cours",
  start: `${DATE}T${start}:00+01:00`,
  end: `${DATE}T${end}:00+01:00`,
  rooms: [],
  teacher: "",
  activityType: "",
  graded: false,
  online: false,
  onlineUrl: "",
  description: "",
  isExam: false,
  allDay: false,
});

const rank = (spot: DinoSpot) => (spot.column === "both" ? [0, 1] : [spot.column]);
const overlaps = (a: { top: number; height: number }, b: { top: number; height: number }) =>
  a.top < b.top + b.height && b.top < a.top + a.height;

/**
 * Aucune place ne touche une carte de ses colonnes ni une pastille, chacune reste dans l'axe
 * et garde la hauteur minimale.
 */
function expectClear(courses: Course[], pxPerMinute: number, axis: Axis, week = false) {
  const spots = dinoSpots(courses, DATE, pxPerMinute, axis, week);
  const cards = CLASSES.map((c) =>
    layoutColumn(coursesOn(courses, DATE, c.id), pxPerMinute, axis).map((p) => p.box),
  );
  const pills = freeBands(courses, DATE, pxPerMinute, axis, week)
    .filter((band) => band.pill)
    .map(({ box, fade }) => ({
      top: box.top + pillCenter(fade, box.height) - 12,
      height: 24,
    }));
  for (const spot of spots) {
    expect(spot.height).toBeGreaterThanOrEqual(MIN_SPOT_HEIGHT);
    expect(spot.top).toBeGreaterThanOrEqual(0);
    expect(spot.top + spot.height).toBeLessThanOrEqual(axisHeight(pxPerMinute, axis));
    for (const column of rank(spot)) {
      for (const card of cards[column]!) expect(overlaps(spot, card)).toBe(false);
    }
    if (spot.column === "both") for (const pill of pills) expect(overlaps(spot, pill)).toBe(false);
  }
  return spots;
}

describe("dinoSpots", () => {
  it("trouve les places de chaque colonne et sous les bandes libres, hors des pastilles", () => {
    // Cyber 8-10 et 15-17, Dev 8-12 et 15-18: Cyber seule libre 10-12 et 17-18, les deux 12-15 et après 18.
    const courses = [
      course("cyber", "08:00", "10:00"),
      course("dev", "08:00", "12:00"),
      course("cyber", "15:00", "17:00"),
      course("dev", "15:00", "18:00"),
    ];
    const spots = expectClear(courses, 1, BASE_AXIS);
    const hour = (h: number) => (h - 8) * 60;
    expect(spots.map((s) => s.column)).toEqual([0, "both", "both", 0, "both"]);
    // Cyber seule de 10:00 à 12:00, à 8 px des cartes, qui finissent elles-mêmes 8 px avant
    // la fin de leur cours (CARD_GAP): la place commence à l'heure pile.
    expect(spots[0]).toMatchObject({ top: hour(10), height: 120, column: 0 });
    // Pause de midi: bande de 12:00 à 15:00 moins 8 px, deux places de part et d'autre de sa
    // pastille centrée, la seconde 12 + 8 px sous son milieu (D060).
    expect(spots[2]!.top).toBe(hour(12) + (hour(15) - hour(12) - 8) / 2 + 20);
    expect(spots[1]!.top + spots[1]!.height).toBe(spots[2]!.top - 40);
    // Fin de journée: sous la pastille, centrée sur les 48 premiers px de la bande; la part
    // au-dessus, contre le cours, est trop basse pour une seconde place.
    expect(spots[4]!.top).toBe(hour(18) + 24 + 20);
    expect(spots[4]!.top + spots[4]!.height).toBe(axisHeight(1, BASE_AXIS));
  });

  it("donne à chaque place une clé qui ne dépend ni de l'échelle ni du début de l'axe", () => {
    const courses = [course("cyber", "10:00", "12:00"), course("dev", "10:00", "11:00")];
    const keys = (px: number, axis: Axis) =>
      dinoSpots(courses, DATE, px, axis).map((spot) => spot.key);
    const base = keys(1, BASE_AXIS);
    expect(new Set(base).size).toBe(base.length);
    expect(base.length).toBeGreaterThan(1);
    expect(keys(1.5, BASE_AXIS)).toEqual(base);
    expect(keys(1, { start: 6, end: 22 })).toEqual(base);
    expect(base[0]).toContain("debut");
  });

  it("donne tout l'axe à un jour sans cours et une colonne entière à une classe sans cours", () => {
    expect(dinoSpots([], DATE, 1, BASE_AXIS)).toMatchObject([
      { top: 0, height: axisHeight(1, BASE_AXIS), column: "both" },
    ]);
    const devOnly = expectClear([course("dev", "10:00", "18:00")], 1, BASE_AXIS);
    expect(devOnly.filter((s) => s.column === 0)).toHaveLength(1);
    expect(devOnly.filter((s) => s.column === 1)).toHaveLength(0);
  });

  it("garde toute place d'au moins 12 px, et laisse de côté les plus basses (#143)", () => {
    // Cyber libre entre 9:00 et ses cours suivants, Dev occupée: 0.8 px par minute.
    const gap = (minutes: number) => [
      course("cyber", "08:00", "09:00"),
      course("cyber", `09:${minutes}`, "20:00"),
      course("dev", "08:00", "20:00"),
    ];
    // 45 minutes: 36 px entre les cartes, 28 px une fois l'air retiré.
    expect(dinoSpots(gap(45), DATE, 0.8, BASE_AXIS)).toMatchObject([{ height: 28, column: 0 }]);
    // 25 minutes: 20 px, 12 px une fois l'air retiré, la plus petite place.
    expect(dinoSpots(gap(25), DATE, 0.8, BASE_AXIS)).toMatchObject([{ height: 12, column: 0 }]);
    // 24 minutes: 11 px, trop bas pour un dino de 12 px.
    expect(dinoSpots(gap(24), DATE, 0.8, BASE_AXIS)).toEqual([]);
    // Cours de 15 minutes relevé à 26 px: la place commence sous la carte affichée.
    const short = [course("cyber", "08:00", "08:15"), course("dev", "08:00", "20:00")];
    const [spot] = expectClear(short, 0.6, BASE_AXIS);
    expect(spot!.top).toBe(26 + 8);
  });

  it("filtre de classe: la classe seule, sur toute la largeur et sans pastille", () => {
    // Cyber 8-10 et 15-17 seule affichée (D048): libre 10-15 et après 17, toute la largeur.
    const cyber = [course("cyber", "08:00", "10:00"), course("cyber", "15:00", "17:00")];
    const hour = (h: number) => (h - BASE_AXIS.start) * 60;
    const spots = dinoSpots(cyber, DATE, 1, BASE_AXIS, false, "cyber");
    expect(spots).toMatchObject([
      { top: hour(10), height: hour(15) - 8 - hour(10), column: "both" },
      { top: hour(17), height: axisHeight(1, BASE_AXIS) - hour(17), column: "both" },
    ]);
    expect(daySlots(cyber, DATE, 1, BASE_AXIS, false, "cyber").pills).toEqual([]);
  });

  it("ne touche jamais une carte ni une pastille sur des jours tirés au hasard", () => {
    let state = 42;
    const random = () => (state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    const time = (minutes: number) =>
      `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    for (let run = 0; run < 500; run++) {
      const courses = Array.from({ length: Math.floor(random() * 7) }, () => {
        const start = 8 * 60 + Math.floor(random() * 44) * 15;
        const end = Math.min(20 * 60, start + 15 * (1 + Math.floor(random() * 12)));
        return course(random() < 0.5 ? "cyber" : "dev", time(start), time(end));
      }).map((c, i) => ({ ...c, uid: `${c.uid}-${i}` }));
      const scale = 0.5 + random();
      expectClear(courses, scale, BASE_AXIS, random() < 0.5);
    }
  });
});

describe("dinoSpots, deux places par grande bande (D060)", () => {
  const both = (end: string, start: string) => [
    course("cyber", "08:00", end),
    course("dev", "08:00", end),
    { ...course("cyber", start, "20:00"), uid: "cyber-late" },
    { ...course("dev", start, "20:00"), uid: "dev-late" },
  ];

  it("pose une place au-dessus et une en dessous de l'étiquette d'une grande bande", () => {
    const courses = both("10:00", "15:00");
    const spots = expectClear(courses, 1, BASE_AXIS);
    const [band] = freeBands(courses, DATE, 1, BASE_AXIS);
    const center = band!.box.top + pillCenter(band!.fade, band!.box.height);
    expect(spots).toHaveLength(2);
    const [above, below] = spots as [DinoSpot, DinoSpot];
    expect(above.top + above.height).toBeLessThanOrEqual(center - 12 - 8);
    expect(below.top).toBeGreaterThanOrEqual(center + 12 + 8);
    for (const spot of spots) {
      expect(spot).toMatchObject({ column: "both" });
      expect(spot.height).toBeGreaterThanOrEqual(PAIR_SPOT_HEIGHT);
    }
    expect(above.with).toBe(below.key);
    expect(below.with).toBe(above.key);
    expect(new Set(spots.map((spot) => spot.key)).size).toBe(2);
  });

  it("les deux places gardent leur clé quand l'échelle change tant qu'elles sont deux", () => {
    const courses = both("10:00", "15:00");
    const keys = (px: number) => dinoSpots(courses, DATE, px, BASE_AXIS).map((spot) => spot.key);
    expect(keys(1.2)).toEqual(keys(1));
  });

  it("garde une seule place quand la plus petite des deux fait moins de 24 px", () => {
    // Bande de 10:00 à 11:30 à 0.8 px par minute: 72 px, pastille de 24 px et 8 px d'air de
    // chaque côté, 12 px de chaque côté: trop bas pour deux places de 24 px.
    const courses = both("10:00", "11:30");
    const spots = dinoSpots(courses, DATE, 0.8, BASE_AXIS).filter((s) => s.column === "both");
    const inBand = spots.filter((spot) => spot.top < 11.5 * 60 * 0.8);
    expect(inBand.length).toBeLessThanOrEqual(1);
    expect(inBand.every((spot) => spot.with === undefined)).toBe(true);
  });

  it("ne garde qu'une place, sans étiquette à encadrer, quand le filtre de classe est actif", () => {
    const spots = dinoSpots(both("10:00", "15:00"), DATE, 1, BASE_AXIS, false, "cyber");
    expect(spots.every((spot) => spot.with === undefined)).toBe(true);
  });

  it("n'a jamais deux places de moins de 24 px ni de places qui touchent la pastille", () => {
    let state = 7;
    const random = () => (state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    for (let run = 0; run < 300; run++) {
      const end = 8 * 60 + 30 * (1 + Math.floor(random() * 4));
      const start = end + 30 * (1 + Math.floor(random() * 10));
      const time = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const courses = both(time(end), time(Math.min(start, 19 * 60)));
      const spots = expectClear(courses, 0.5 + random(), BASE_AXIS, random() < 0.5);
      for (const spot of spots) {
        if (spot.with === undefined) continue;
        expect(spot.height).toBeGreaterThanOrEqual(PAIR_SPOT_HEIGHT);
        expect(spots.find((other) => other.key === spot.with)?.with).toBe(spot.key);
      }
    }
  });
});

describe("daySlots", () => {
  it("place les pastilles à dino et les places libres dans le jour, de 0 à 1", () => {
    const courses = [course("cyber", "08:00", "12:00"), course("dev", "13:00", "16:00")];
    const slots = daySlots(courses, DATE, 1, BASE_AXIS);
    expect(slots.pills).toHaveLength(dinoPills(courses, DATE, 1, BASE_AXIS));
    expect(slots.spots).toHaveLength(dinoSpots(courses, DATE, 1, BASE_AXIS).length);
    for (const place of [...slots.pills, ...slots.spots]) {
      expect(place.x).toBeGreaterThanOrEqual(0);
      expect(place.x).toBeLessThanOrEqual(1);
      expect(place.y).toBeGreaterThan(0);
      expect(place.y).toBeLessThan(1);
    }
    // Cyber seule libre l'après-midi: à gauche du jour.
    expect(slots.spots.some((p) => p.x === 0.25)).toBe(true);
  });

  it("relie les deux places d'une même bande par `with`", () => {
    const courses = [
      course("cyber", "08:00", "10:00"),
      course("dev", "08:00", "10:00"),
      { ...course("cyber", "15:00", "17:00"), uid: "c2" },
      { ...course("dev", "15:00", "17:00"), uid: "d2" },
    ];
    const { spots } = daySlots(courses, DATE, 1, BASE_AXIS);
    const paired = spots.filter((spot) => "with" in spot);
    expect(paired).toHaveLength(2);
    expect(paired[0]!.with).toBe(paired[1]!.key);
    expect(paired[1]!.with).toBe(paired[0]!.key);
  });

  it("ne retient que les cartes qui ont la place d'un dino, à leur milieu dans leur colonne", () => {
    const courses = [course("cyber", "08:00", "12:00"), course("dev", "13:00", "16:00")];
    const [cyber, dev] = courses as [Course, Course];
    const none = daySlots(courses, DATE, 1, BASE_AXIS);
    expect(none.cards).toEqual([]);
    const some = daySlots(courses, DATE, 1, BASE_AXIS, false, null, new Set([cardKey(DATE, dev)]));
    expect(some.cards).toHaveLength(1);
    // Dev est la moitié droite du jour; son dino se pose dans le coin droit de la carte.
    expect(some.cards[0]!.key).toBe(cardKey(DATE, dev));
    expect(some.cards[0]!.x).toBeCloseTo(0.5 + 0.5 * 0.85, 5);
    // 13:00 à 16:00 sur l'axe de 8:00 à 20:00 à 1 px par minute: carte de 300 à 472 px, dino
    // à 28 px du bas.
    expect(some.cards[0]!.y).toBeCloseTo((472 - 28) / 720, 5);
    const only = daySlots(
      courses,
      DATE,
      1,
      BASE_AXIS,
      false,
      "cyber",
      new Set([cardKey(DATE, cyber)]),
    );
    expect(only.cards[0]!.x).toBeCloseTo(0.85, 5);
  });
});
