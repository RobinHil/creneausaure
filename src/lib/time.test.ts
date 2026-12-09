import { describe, expect, it } from "vitest";
import { PARIS, toParisIso, zonedToInstant } from "./time.ts";

const at = (year: number, month: number, day: number, hour: number, minute = 0) => ({
  year,
  month,
  day,
  hour,
  minute,
  second: 0,
});

describe("zonedToInstant", () => {
  it("lit une heure d'hiver et une heure d'été à Paris", () => {
    expect(zonedToInstant(at(2026, 12, 9, 8, 30), PARIS).toISOString()).toBe(
      "2026-12-09T07:30:00.000Z",
    );
    expect(zonedToInstant(at(2026, 7, 1, 8, 30), PARIS).toISOString()).toBe(
      "2026-07-01T06:30:00.000Z",
    );
  });

  it("encadre les changements d'heure de mars et d'octobre", () => {
    expect(zonedToInstant(at(2026, 3, 29, 1, 59), PARIS).toISOString()).toBe(
      "2026-03-29T00:59:00.000Z",
    );
    expect(zonedToInstant(at(2026, 3, 29, 3, 0), PARIS).toISOString()).toBe(
      "2026-03-29T01:00:00.000Z",
    );
    // 02:30 n'existe pas le 29 mars: décalée à 03:30
    expect(zonedToInstant(at(2026, 3, 29, 2, 30), PARIS).toISOString()).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    // 02:30 existe deux fois le 25 octobre: la première est retenue
    expect(zonedToInstant(at(2026, 10, 25, 2, 30), PARIS).toISOString()).toBe(
      "2026-10-25T00:30:00.000Z",
    );
    expect(zonedToInstant(at(2026, 10, 25, 3, 0), PARIS).toISOString()).toBe(
      "2026-10-25T02:00:00.000Z",
    );
  });

  it("lit les autres fuseaux IANA", () => {
    expect(zonedToInstant(at(2026, 12, 9, 8, 30), "America/New_York").toISOString()).toBe(
      "2026-12-09T13:30:00.000Z",
    );
  });
});

describe("toParisIso", () => {
  it("écrit l'heure de Paris avec son décalage", () => {
    expect(toParisIso(new Date("2026-12-09T07:30:00Z"))).toBe("2026-12-09T08:30:00+01:00");
    expect(toParisIso(new Date("2026-07-01T06:30:00Z"))).toBe("2026-07-01T08:30:00+02:00");
    expect(toParisIso(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01T00:30:00+01:00");
    expect(toParisIso(new Date("2026-10-25T00:30:00Z"))).toBe("2026-10-25T02:30:00+02:00");
    expect(toParisIso(new Date("2026-10-25T01:30:00Z"))).toBe("2026-10-25T02:30:00+01:00");
  });
});
