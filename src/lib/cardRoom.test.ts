import { describe, expect, it } from "vitest";
import { type Box, MIN_ROOM, cardRoom, nowLineBox } from "./cardRoom.ts";

const box = (left: number, top: number, right: number, bottom: number): Box => ({
  left,
  top,
  right,
  bottom,
});

/** Carte de 200 x 80 px, contour de 2 px: la place libre court de 5 à 195 px et de 5 à 75 px. */
const card = { width: 200, height: 80, border: 2, max: 56 } as const;

describe("cardRoom", () => {
  it("laisse la carte vide au dino, plafonné, dans son coin bas droit", () => {
    expect(cardRoom({ ...card, ink: [] })).toEqual({ left: 139, top: 19, size: 56 });
  });

  it("pose le dino à droite du texte, à 2 px de lui", () => {
    // Texte sur toute la hauteur jusqu'à 120 px: reste 120 + 2 -> 195, soit 73 px de large pour 70 de haut.
    const room = cardRoom({ ...card, ink: [box(7, 7, 120, 70)] })!;
    expect(room.left).toBeGreaterThanOrEqual(122);
    expect(room.left + room.size).toBeLessThanOrEqual(195);
    expect(room.size).toBe(56);
  });

  it("prend la bande sous le texte quand la colonne de droite est trop étroite", () => {
    const room = cardRoom({ ...card, ink: [box(7, 7, 190, 40)] })!;
    expect(room.top).toBeGreaterThanOrEqual(42);
    expect(room.top + room.size).toBeLessThanOrEqual(75);
    expect(room.size).toBe(33);
  });

  it("garde 3 px de contour: il faut 22 px de haut pour un carré de 12 px", () => {
    expect(cardRoom({ width: 200, height: 21, border: 2, ink: [], max: 56 })).toBeNull();
    expect(cardRoom({ width: 200, height: 22, border: 2, ink: [], max: 56 })).toEqual({
      left: 183,
      top: 5,
      size: 12,
    });
  });

  it("ne pose rien sous 12 px, texte compris", () => {
    // Reste 195 - 186 = 9 px à droite du texte, et rien sous lui.
    expect(cardRoom({ ...card, ink: [box(7, 7, 184, 73)] })).toBeNull();
    // Juste assez: 12 px à droite, texte à 2 px.
    const room = cardRoom({ ...card, ink: [box(7, 7, 181, 73)] });
    expect(room).toEqual({ left: 183, top: 63, size: MIN_ROOM });
  });

  it("ne chevauche jamais une boîte de texte, ni son air de 2 px", () => {
    const ink = [box(7, 7, 90, 21), box(7, 23, 70, 36), box(7, 38, 150, 51)];
    const room = cardRoom({ ...card, ink })!;
    for (const b of ink) {
      const apart =
        room.left >= b.right + 2 ||
        room.left + room.size <= b.left - 2 ||
        room.top >= b.bottom + 2 ||
        room.top + room.size <= b.top - 2;
      expect(apart).toBe(true);
    }
  });

  it("laisse de côté l'estompage vers la borne de l'axe", () => {
    const room = cardRoom({ ...card, ink: [], fadeTop: 40 })!;
    expect(room.top).toBeGreaterThanOrEqual(45);
    expect(room.size).toBe(30);
    expect(cardRoom({ ...card, ink: [], fadeTop: 40, fadeBottom: 20 })).toBeNull();
  });

  it("évite la ligne de l'heure qui traverse la carte", () => {
    const line = nowLineBox(200, 40);
    const room = cardRoom({ ...card, ink: [line] })!;
    const above = room.top + room.size <= line.top - 2;
    const below = room.top >= line.bottom + 2;
    expect(above || below).toBe(true);
  });
});
