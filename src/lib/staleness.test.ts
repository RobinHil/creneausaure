import { describe, expect, it } from "vitest";
import { isStale } from "./staleness.ts";

const generatedAt = "2026-12-09T00:31:00+01:00";

describe("isStale", () => {
  it("ne signale rien à 36 heures pile", () => {
    expect(isStale(generatedAt, new Date("2026-12-10T12:31:00+01:00"))).toBe(false);
  });

  it("signale les données une milliseconde après 36 heures", () => {
    expect(isStale(generatedAt, new Date("2026-12-10T12:31:00.001+01:00"))).toBe(true);
  });

  it("ne signale pas des données de la nuit", () => {
    expect(isStale(generatedAt, new Date("2026-12-09T10:00:00+01:00"))).toBe(false);
  });

  it("compte en heures réelles, changement d'heure compris", () => {
    // Nuit du passage à l'heure d'été: 36 heures réelles finissent à 13:00 heure de Paris.
    const night = "2026-03-29T00:00:00+01:00";
    expect(isStale(night, new Date("2026-03-30T13:00:00+02:00"))).toBe(false);
    expect(isStale(night, new Date("2026-03-30T13:01:00+02:00"))).toBe(true);
  });
});
