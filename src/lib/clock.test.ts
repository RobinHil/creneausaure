import { describe, expect, it } from "vitest";
import { msToNextMinute, systemClock } from "./clock.ts";

describe("msToNextMinute", () => {
  it("attend la prochaine minute pleine", () => {
    expect(msToNextMinute(new Date("2026-12-09T10:30:00+01:00"))).toBe(60_000);
    expect(msToNextMinute(new Date("2026-12-09T10:30:59.250+01:00"))).toBe(750);
    expect(msToNextMinute(new Date("2026-12-09T10:30:15+01:00"))).toBe(45_000);
  });
});

describe("systemClock", () => {
  it("lit l'heure de la machine", () => {
    const before = Date.now();
    const now = systemClock().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});
