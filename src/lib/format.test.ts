import { describe, expect, it } from "vitest";
import { formatDayTitle, formatTime, formatUpdatedAt } from "./format.ts";

describe("format", () => {
  it("écrit le jour en toutes lettres", () => {
    expect(formatDayTitle("2026-12-09")).toBe("mercredi 9 décembre");
    expect(formatDayTitle("2027-01-01")).toBe("vendredi 1 janvier");
  });

  it("écrit l'heure de Paris sur 24 h", () => {
    expect(formatTime(new Date("2026-12-09T07:05:00Z"))).toBe("08:05");
    expect(formatTime(new Date("2026-07-01T16:30:00Z"))).toBe("18:30");
  });

  it("écrit la mention de mise à jour depuis generatedAt", () => {
    expect(formatUpdatedAt("2026-12-09T00:31:00+01:00")).toBe("mis à jour le 9 déc. à 00:31");
    // 23:31 UTC le 8 est déjà le 9 à Paris
    expect(formatUpdatedAt("2026-12-08T23:31:00Z")).toBe("mis à jour le 9 déc. à 00:31");
  });
});
