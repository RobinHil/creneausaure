import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DinoSpot } from "../lib/dinoSpots.ts";
import DinoSpots from "./DinoSpots.tsx";

const spot = (key: string, extra: Partial<DinoSpot> = {}): DinoSpot => ({
  key,
  top: 10,
  height: 40,
  column: "both",
  ...extra,
});

/** Attribut `style` de chaque place rendue, dans l'ordre. */
function styles(spots: DinoSpot[]) {
  const html = renderToString(
    <DinoSpots spots={spots} dinos={spots.map(() => "trex" as const)} max={140} />,
  );
  return [...html.matchAll(/class="dino-place ([^"]*)" style="([^"]*)"/g)].map((m) => ({
    className: m[1]!,
    style: m[2]!,
  }));
}

describe("DinoSpots", () => {
  it("pose une place verticale sur toute la largeur, sans bords latéraux", () => {
    const [place] = styles([spot("a")]);
    expect(place!.className).toContain("inset-x-0");
    expect(place!.style).toContain("top:10px");
    expect(place!.style).not.toContain("left");
    expect(place!.style).not.toContain("right");
  });

  it("pose une place latérale de 8 px du bord à la distance de la ligne médiane", () => {
    const [left, right] = styles([
      spot("a", { side: "left", reach: 83 }),
      spot("a#1", { side: "right", reach: 83 }),
    ]);
    expect(left!.className).not.toContain("inset-x-0");
    expect(left!.style).toContain("left:8px");
    expect(left!.style).toContain("right:calc(50% + 83px)");
    expect(right!.style).toContain("right:8px");
    expect(right!.style).toContain("left:calc(50% + 83px)");
  });
});
