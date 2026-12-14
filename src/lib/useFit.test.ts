import { describe, expect, it } from "vitest";
import { MIN_TITLE_SIZE, fittedSize } from "./useFit.ts";

describe("fittedSize", () => {
  it("garde la taille prévue quand le texte tient, à un demi-pixel près", () => {
    expect(fittedSize(180, 192, 20, MIN_TITLE_SIZE)).toBe(20);
    expect(fittedSize(192.4, 192, 20, MIN_TITLE_SIZE)).toBe(20);
  });

  it("réduit par pas de 0.5 px à la plus grande taille qui tient vraiment", () => {
    // "mercredi 9 décembre": 200 px à 20 px dans 192 px, soit 19.2 px au plus
    expect(fittedSize(200, 192, 20, MIN_TITLE_SIZE)).toBe(19);
    expect(fittedSize(207, 192, 20, MIN_TITLE_SIZE)).toBe(18.5);
    for (const width of [193, 200, 207, 223]) {
      const size = fittedSize(width, 192, 20, MIN_TITLE_SIZE)!;
      expect((width * size) / 20).toBeLessThanOrEqual(192);
    }
  });

  it("descend jusqu'à 17 px, sans la marge du demi-pixel", () => {
    expect(fittedSize(225.8, 192, 20, MIN_TITLE_SIZE)).toBe(17);
    // À 17 px, 226.4 px deviendraient 192.44 px: plus de place, donc forme abrégée.
    expect(fittedSize(226.4, 192, 20, MIN_TITLE_SIZE)).toBeNull();
  });

  it("abrège quand même 17 px ne suffit pas", () => {
    expect(fittedSize(114, 91, 20, MIN_TITLE_SIZE)).toBeNull();
  });

  it("réduit une pastille d'horaires de 11 px jusqu'à 10 px, pas en dessous", () => {
    // "12:15 - 13:30" avec son dino: 130 px à 11 px
    expect(fittedSize(130, 120, 11, 10)).toBe(10);
    expect(fittedSize(130, 117, 11, 10)).toBeNull();
    expect(fittedSize(130, 128, 10, 10)).toBeNull();
  });

  it("ne touche à rien sans mesure exploitable", () => {
    expect(fittedSize(Number.NaN, 192, 20, MIN_TITLE_SIZE)).toBe(20);
    expect(fittedSize(200, 0, 20, MIN_TITLE_SIZE)).toBe(20);
  });
});
