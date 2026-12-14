import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SPECIES, isMirrored } from "../lib/drawDinos.ts";
import { MOODS } from "../lib/mood.ts";
import { DinoFacing } from "./dinoFacing.ts";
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

describe("sens du dino", () => {
  const MIRROR = "-scale-x-100";
  // Une graine où l'emplacement "a" regarde d'un côté et "b" de l'autre.
  const seed = Array.from({ length: 64 }, (_, i) => i).find(
    (s) => isMirrored(s, "a") !== isMirrored(s, "b"),
  )!;
  const render = (slot: string) =>
    renderToString(
      <DinoFacing value={seed}>
        <Dino species="trex" slot={slot} className="size-8" />
      </DinoFacing>,
    );

  it("reste à l'endroit sans graine", () => {
    expect(renderToString(<Dino species="trex" slot="a" className="size-8" />)).not.toContain(
      MIRROR,
    );
  });

  it("se retourne selon la graine et la clé de son emplacement, sans changer le reste", () => {
    const [a, b] = [render("a"), render("b")];
    expect(a.includes(MIRROR)).toBe(isMirrored(seed, "a"));
    expect(b.includes(MIRROR)).toBe(isMirrored(seed, "b"));
    expect(
      a
        .replace(/ ?-scale-x-100/, "")
        .replace(/ (id|clip-path|data-sens|data-emplacement)="[^"]*"/g, ""),
    ).toBe(
      b
        .replace(/ ?-scale-x-100/, "")
        .replace(/ (id|clip-path|data-sens|data-emplacement)="[^"]*"/g, ""),
    );
    expect(a).toContain('aria-hidden="true"');
    expect(a).toContain('viewBox="0 0 124 100"');
  });

  it("rend le même sens à un emplacement rendu deux fois", () => {
    expect(render("a").includes(MIRROR)).toBe(render("a").includes(MIRROR));
  });
});
