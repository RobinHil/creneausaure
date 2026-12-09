import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SPECIES } from "../lib/drawDinos.ts";
import { Dino } from "./Dinos.tsx";

// Reflets blancs des yeux ouverts, absents des paupières fermées.
const OPEN_EYE = /<circle[^>]*fill="#fff"/;

describe("Dino", () => {
  it.each(SPECIES)("%s a une variante endormie aux yeux fermés", (species) => {
    const asleep = renderToString(<Dino species={species} humeur="endormi" />);
    expect(asleep).not.toMatch(OPEN_EYE);
    for (const humeur of ["content", "inquiet"] as const) {
      expect(renderToString(<Dino species={species} humeur={humeur} />)).toMatch(OPEN_EYE);
    }
  });
});
