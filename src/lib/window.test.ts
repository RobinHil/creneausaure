import { describe, expect, it } from "vitest";
import {
  addDays,
  daysSinceMonday,
  moveToWeek,
  parisDate,
  scheduleWindow,
  stepDay,
  stepWeek,
  weekIndex,
  windowBounds,
} from "./window.ts";

function check(now: string, start: string, end: string, from: string, until: string) {
  const window = scheduleWindow(new Date(now));
  expect(window).toEqual({ start, end });
  const bounds = windowBounds(window);
  expect(bounds.from.toISOString()).toBe(from);
  expect(bounds.until.toISOString()).toBe(until);
}

describe("scheduleWindow", () => {
  it("va du lundi de la semaine précédente au dimanche de la semaine suivante", () => {
    // mercredi 9 décembre 2026, 00:31 à Paris
    check(
      "2026-12-08T23:31:00Z",
      "2026-11-30",
      "2026-12-20",
      "2026-11-29T23:00:00.000Z",
      "2026-12-20T23:00:00.000Z",
    );
  });

  it("prend le jour de Paris, pas celui d'UTC, en début et fin de semaine", () => {
    // lundi 7 décembre, 00:00 à Paris (encore dimanche en UTC)
    expect(scheduleWindow(new Date("2026-12-06T23:00:00Z"))).toEqual({
      start: "2026-11-30",
      end: "2026-12-20",
    });
    // dimanche 6 décembre, 23:59 à Paris
    expect(scheduleWindow(new Date("2026-12-06T22:59:00Z"))).toEqual({
      start: "2026-11-23",
      end: "2026-12-13",
    });
  });

  it("passe le 1er janvier", () => {
    // vendredi 1er janvier 2027, 00:30 à Paris (31 décembre en UTC)
    check(
      "2026-12-31T23:30:00Z",
      "2026-12-21",
      "2027-01-10",
      "2026-12-20T23:00:00.000Z",
      "2027-01-10T23:00:00.000Z",
    );
    // lundi 4 janvier 2027: la semaine précédente est en 2026
    check(
      "2027-01-04T08:00:00Z",
      "2026-12-28",
      "2027-01-17",
      "2026-12-27T23:00:00.000Z",
      "2027-01-17T23:00:00.000Z",
    );
  });

  it("traverse le passage à l'heure d'été de mars", () => {
    // dimanche 29 mars 2026, jour du changement
    check(
      "2026-03-29T12:00:00Z",
      "2026-03-16",
      "2026-04-05",
      "2026-03-15T23:00:00.000Z",
      "2026-04-05T22:00:00.000Z",
    );
    // lundi 30 mars, 00:30 à Paris
    check(
      "2026-03-29T22:30:00Z",
      "2026-03-23",
      "2026-04-12",
      "2026-03-22T23:00:00.000Z",
      "2026-04-12T22:00:00.000Z",
    );
  });

  it("traverse le passage à l'heure d'hiver d'octobre", () => {
    // dimanche 25 octobre 2026, 23:30 à Paris
    check(
      "2026-10-25T22:30:00Z",
      "2026-10-12",
      "2026-11-01",
      "2026-10-11T22:00:00.000Z",
      "2026-11-01T23:00:00.000Z",
    );
    // lundi 26 octobre, 00:30 à Paris
    check(
      "2026-10-25T23:30:00Z",
      "2026-10-19",
      "2026-11-08",
      "2026-10-18T22:00:00.000Z",
      "2026-11-08T23:00:00.000Z",
    );
  });
});

describe("dates civiles", () => {
  it("ajoute des jours à travers mois et années", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("donne la date de Paris", () => {
    expect(parisDate(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(parisDate(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(parisDate(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
});

describe("stepDay", () => {
  const window = { start: "2026-11-30", end: "2026-12-20" };

  it("avance et recule d'un jour dans la fenêtre", () => {
    expect(stepDay("2026-12-08", 1, window)).toBe("2026-12-09");
    expect(stepDay("2026-12-09", -1, window)).toBe("2026-12-08");
    expect(stepDay("2026-12-01", -1, window)).toBe("2026-11-30");
  });

  it("s'arrête aux bornes de la fenêtre", () => {
    expect(stepDay("2026-11-30", -1, window)).toBeNull();
    expect(stepDay("2026-12-20", 1, window)).toBeNull();
  });
});

describe("daysSinceMonday", () => {
  it("compte de 0 le lundi à 6 le dimanche", () => {
    expect(daysSinceMonday("2026-12-07")).toBe(0);
    expect(daysSinceMonday("2026-12-09")).toBe(2);
    expect(daysSinceMonday("2026-12-13")).toBe(6);
  });
});

describe("semaines de la fenêtre", () => {
  const window = { start: "2026-11-30", end: "2026-12-20" };

  it("range chaque jour dans sa semaine, du lundi au dimanche", () => {
    expect(weekIndex("2026-11-30", window)).toBe(0);
    expect(weekIndex("2026-12-06", window)).toBe(0);
    expect(weekIndex("2026-12-07", window)).toBe(1);
    expect(weekIndex("2026-12-13", window)).toBe(1);
    expect(weekIndex("2026-12-14", window)).toBe(2);
    expect(weekIndex("2026-12-20", window)).toBe(2);
  });

  it("garde le jour de la semaine en changeant de semaine", () => {
    // jeudi 10 décembre
    expect(moveToWeek("2026-12-10", 2, window)).toBe("2026-12-17");
    expect(moveToWeek("2026-12-10", 0, window)).toBe("2026-12-03");
    expect(moveToWeek("2026-12-10", 1, window)).toBe("2026-12-10");
    expect(moveToWeek("2026-12-20", 0, window)).toBe("2026-12-06");
  });

  it("passe à la semaine voisine et s'arrête aux bornes", () => {
    expect(stepWeek("2026-12-09", 1, window)).toBe("2026-12-16");
    expect(stepWeek("2026-12-09", -1, window)).toBe("2026-12-02");
    expect(stepWeek("2026-12-02", -1, window)).toBeNull();
    expect(stepWeek("2026-12-16", 1, window)).toBeNull();
    expect(stepWeek("2026-12-20", -1, window)).toBe("2026-12-13");
  });

  it("traverse un changement d'année", () => {
    const winter = { start: "2026-12-21", end: "2027-01-10" };
    expect(weekIndex("2027-01-01", winter)).toBe(1);
    expect(moveToWeek("2027-01-01", 2, winter)).toBe("2027-01-08");
  });
});
