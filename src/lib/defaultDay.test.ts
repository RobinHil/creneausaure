import { describe, expect, it } from "vitest";
import { defaultDay } from "./defaultDay.ts";
import { scheduleWindow } from "./window.ts";

describe("defaultDay", () => {
  it("garde le jour de Paris du lundi au vendredi", () => {
    expect(defaultDay(new Date("2026-12-07T08:00:00+01:00"))).toBe("2026-12-07");
    expect(defaultDay(new Date("2026-12-09T10:00:00+01:00"))).toBe("2026-12-09");
    expect(defaultDay(new Date("2026-12-11T23:59:00+01:00"))).toBe("2026-12-11");
  });

  it("ouvre sur le lundi suivant un samedi ou un dimanche", () => {
    expect(defaultDay(new Date("2026-12-12T00:00:00+01:00"))).toBe("2026-12-14");
    expect(defaultDay(new Date("2026-12-13T23:59:00+01:00"))).toBe("2026-12-14");
  });

  it("suit la date de Paris, pas celle d'UTC", () => {
    // vendredi 11 décembre, 23:30 UTC: déjà samedi à Paris
    expect(defaultDay(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-14");
    // dimanche 13 décembre, 23:30 UTC: déjà lundi à Paris
    expect(defaultDay(new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-14");
  });

  it("passe d'un mois et d'une année à l'autre", () => {
    // samedi 2 janvier 2027
    expect(defaultDay(new Date("2027-01-02T12:00:00+01:00"))).toBe("2027-01-04");
    // dimanche 31 janvier 2027
    expect(defaultDay(new Date("2027-01-31T12:00:00+01:00"))).toBe("2027-02-01");
  });

  it("reste dans la fenêtre de trois semaines", () => {
    for (const now of ["2026-12-12T12:00:00+01:00", "2026-12-13T12:00:00+01:00"]) {
      const window = scheduleWindow(new Date(now));
      const day = defaultDay(new Date(now));
      expect(day >= window.start && day <= window.end).toBe(true);
    }
  });
});
