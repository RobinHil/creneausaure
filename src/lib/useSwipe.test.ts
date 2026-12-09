import { describe, expect, it } from "vitest";
import { SWIPE_MIN_DISTANCE, swipeStep } from "./useSwipe.ts";

describe("swipeStep", () => {
  it("vers la gauche, passe au jour suivant; vers la droite, au précédent", () => {
    expect(swipeStep(-120, 10)).toBe(1);
    expect(swipeStep(120, -10)).toBe(-1);
  });

  it("ignore un geste trop court", () => {
    expect(swipeStep(-(SWIPE_MIN_DISTANCE - 1), 0)).toBe(0);
    expect(swipeStep(-SWIPE_MIN_DISTANCE, 0)).toBe(1);
  });

  it("ignore un geste surtout vertical, même long à l'horizontale", () => {
    expect(swipeStep(-80, 300)).toBe(0);
    expect(swipeStep(80, -60)).toBe(0);
    expect(swipeStep(-100, 50)).toBe(1);
  });
});
