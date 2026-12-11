import { describe, expect, it } from "vitest";
import { FLICK_VELOCITY, releaseSnap } from "./useSheetDrag.ts";

// Feuille de 828 px dont le résumé montre 247 px: cran moyen à 581 px du plein cran.
const offsets = { full: 0, medium: 581, closed: 828 };
const slow = FLICK_VELOCITY / 2;
const fast = FLICK_VELOCITY * 2;

describe("releaseSnap", () => {
  it("relâchée lentement, la feuille va au cran le plus proche", () => {
    expect(releaseSnap(250, 0, offsets)).toBe("full");
    expect(releaseSnap(320, -slow, offsets)).toBe("medium");
    expect(releaseSnap(690, slow, offsets)).toBe("medium");
    expect(releaseSnap(720, 0, offsets)).toBe("closed");
  });

  it("lancée, elle file au premier cran au-delà dans le sens du geste", () => {
    expect(releaseSnap(520, -fast, offsets)).toBe("full");
    expect(releaseSnap(60, fast, offsets)).toBe("medium");
    expect(releaseSnap(620, fast, offsets)).toBe("closed");
    // Lancée vers le bas depuis le plein cran, elle s'arrête au cran moyen sans le sauter.
    expect(releaseSnap(570, fast, offsets)).toBe("medium");
  });

  it("ne dépasse pas les crans extrêmes", () => {
    expect(releaseSnap(0, -fast, offsets)).toBe("full");
    expect(releaseSnap(828, fast, offsets)).toBe("closed");
  });

  it("sans cran moyen (paysage), passe du plein écran à la fermeture", () => {
    const landscape = { full: 0, medium: null, closed: 374 };
    expect(releaseSnap(120, 0, landscape)).toBe("full");
    expect(releaseSnap(200, 0, landscape)).toBe("closed");
    expect(releaseSnap(40, fast, landscape)).toBe("closed");
  });
});
