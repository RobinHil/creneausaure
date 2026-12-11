import { describe, expect, it } from "vitest";
import { SWIPE_MIN_DISTANCE, dragPose, swipeStep } from "./useSwipe.ts";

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

describe("dragPose", () => {
  it("suit le doigt et s'estompe vers le jour qui vient, jusqu'à 40 %", () => {
    expect(dragPose(-50, true)).toEqual({ x: -50, opacity: 0.8 });
    expect(dragPose(125, true)).toEqual({ x: 125, opacity: 0.5 });
    expect(dragPose(-400, true)).toEqual({ x: -400, opacity: 0.4 });
    expect(dragPose(0, true)).toEqual({ x: 0, opacity: 1 });
  });

  it("sans jour de ce côté, résiste au tiers du geste et reste opaque", () => {
    expect(dragPose(-90, false)).toEqual({ x: -30, opacity: 1 });
    expect(dragPose(150, false)).toEqual({ x: 50, opacity: 1 });
  });
});
