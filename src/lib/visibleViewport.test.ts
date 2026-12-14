import { describe, expect, it } from "vitest";
import { readVisibleViewport } from "./visibleViewport.ts";

const visual = (height: number, offsetTop = 0, scale = 1) => ({ height, offsetTop, scale });

describe("readVisibleViewport", () => {
  it("sans barre qui masque, la hauteur visible est celle de la fenêtre", () => {
    expect(readVisibleViewport({ innerHeight: 844, visualViewport: visual(844) })).toEqual({
      height: 844,
      hidden: 0,
    });
  });

  it("une barre en bas qui recouvre 56 px réduit la hauteur et se retranche du bas", () => {
    expect(readVisibleViewport({ innerHeight: 844, visualViewport: visual(788) })).toEqual({
      height: 788,
      hidden: 56,
    });
  });

  it("le décalage du viewport visuel ne compte pas comme du bas masqué", () => {
    expect(readVisibleViewport({ innerHeight: 844, visualViewport: visual(788, 56) })).toEqual({
      height: 788,
      hidden: 0,
    });
  });

  it("page agrandie ou sans viewport visuel, la mise en page seule fait foi", () => {
    expect(readVisibleViewport({ innerHeight: 844, visualViewport: visual(400, 100, 2) })).toEqual({
      height: 844,
      hidden: 0,
    });
    expect(readVisibleViewport({ innerHeight: 844, visualViewport: null })).toEqual({
      height: 844,
      hidden: 0,
    });
  });

  it("ne dépasse jamais la fenêtre", () => {
    expect(readVisibleViewport({ innerHeight: 700, visualViewport: visual(800) })).toEqual({
      height: 700,
      hidden: 0,
    });
  });
});
