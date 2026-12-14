import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SPECIES } from "../lib/drawDinos.ts";
import { MOODS } from "../lib/mood.ts";
import { Dino } from "./Dinos.tsx";

// Reflets blancs des yeux ouverts, absents des paupières fermées.
const OPEN_EYE = /<circle[^>]*fill="#fff"/;

describe("Dino", () => {
  it.each(SPECIES)("%s a une variante endormie aux yeux fermés", (species) => {
    const asleep = renderToString(<Dino species={species} humeur="endormi" />);
    expect(asleep).not.toMatch(OPEN_EYE);
    for (const humeur of ["content", "inquiet", "triste"] as const) {
      expect(renderToString(<Dino species={species} humeur={humeur} />)).toMatch(OPEN_EYE);
    }
  });
});

describe("humeur triste", () => {
  it.each(SPECIES)("%s rend chaque humeur, la triste différente des autres", (species) => {
    const rendus = MOODS.map((humeur) =>
      renderToString(<Dino species={species} humeur={humeur} />),
    );
    for (const rendu of rendus) expect(rendu).toMatch(/^<svg /);
    expect(new Set(rendus).size).toBe(MOODS.length);
  });

  it.each(SPECIES)("%s garde son contour et ses couleurs en triste", (species) => {
    const couleurs = (humeur: (typeof MOODS)[number]) =>
      new Set(
        renderToString(<Dino species={species} humeur={humeur} />).match(
          /(?:fill|stroke)="(?!none)[^"]+"/g,
        ),
      );
    const content = couleurs("content");
    // Seule la larme ajoute une couleur: le contour et la peau restent ceux des autres humeurs.
    for (const couleur of couleurs("triste")) {
      if (couleur !== 'fill="#8fd8ff"') expect(content).toContain(couleur);
    }
  });
});
