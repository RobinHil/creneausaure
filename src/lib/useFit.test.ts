import { describe, expect, it } from "vitest";
import { MIN_TITLE_SIZE, fittedSize, shapeOf } from "./useFit.ts";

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

describe("shapeOf, libellé précédé d'un dino", () => {
  const dino = { em: 0.9, gap: 4 };
  const shape = (width: number, space: number, adornment?: typeof dino) =>
    shapeOf(width, space, 20, "21px", MIN_TITLE_SIZE, adornment);

  it("garde le dino et la taille prévue quand tout tient", () => {
    // 100 px de texte, 18 px de dino et 4 px d'écart dans 130 px
    expect(shape(100, 130, dino)).toEqual({ short: false });
  });

  it("réduit le texte et le dino ensemble avant de retirer l'un des deux", () => {
    // 150 + 18 + 4 = 172 px dans 160 px: le dino est en em, il rétrécit avec la taille
    const fit = shape(150, 160, dino);
    expect(fit.short).toBe(false);
    expect(fit.bare).toBeUndefined();
    const size = parseFloat(fit.style!.fontSize as string);
    expect(size).toBeLessThan(20);
    expect((150 * size) / 20 + 0.9 * size + 4).toBeLessThanOrEqual(160);
    expect(fit.style!.lineHeight).toBe("21px");
  });

  it("retire le dino avant d'abréger le libellé", () => {
    // À 17 px: 127.5 + 15.3 + 4 = 146.8 px, trop pour 140 px; le libellé seul y tient à 18.5 px
    const fit = shape(150, 140, dino);
    expect(fit.short).toBe(false);
    expect(fit.bare).toBe(true);
    expect(fit.style).toEqual(shape(150, 140).style);
  });

  it("abrège seulement quand le libellé seul ne tient pas à 17 px", () => {
    expect(shape(150, 120, dino)).toEqual({ short: true });
  });

  it("laisse la taille prévue sans dino, quel que soit l'écart", () => {
    expect(shape(100, 130)).toEqual({ short: false });
    expect(shape(100, 3, dino)).toEqual({ short: true });
  });
});
