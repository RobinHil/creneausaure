import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BASE_AXIS } from "../lib/dayLayout.ts";
import { freeBands } from "../lib/freeSlots.ts";
import type { Course } from "../lib/snapshot.ts";
import FreeBand from "./FreeBand.tsx";

const course = (classId: Course["classId"], start: string, end: string): Course => ({
  uid: `${classId}-${start}`,
  classId,
  title: "Cours",
  start: `2026-12-09T${start}:00+01:00`,
  end: `2026-12-09T${end}:00+01:00`,
  rooms: [],
  teacher: "",
  activityType: "",
  graded: false,
  online: false,
  onlineUrl: "",
  description: "",
  isExam: false,
  allDay: false,
});

/** Classes du dino de la pastille affichée (la première), hors copies mesurées. */
function shown(courses: Course[], scale: number, week = false) {
  const [band] = freeBands(courses, "2026-12-09", scale, BASE_AXIS, week);
  const html = renderToString(<FreeBand band={band!} axis={BASE_AXIS} week={week} dino="trex" />);
  const visible = html.split("data-measure")[0]!;
  return {
    band: band!,
    dino: visible.match(/<svg[^>]*class="([^"]*)"/)?.[1] ?? null,
    // Classes de la pastille affichée; en rendu serveur, les formes à mesurer sont absentes.
    pill: visible.match(/<span aria-hidden="true" class="([^"]*rounded-full[^"]*)"/)?.[1] ?? null,
  };
}

describe("FreeBand", () => {
  it("pose un dino de 18 px dans une bande de 32 px ou plus, de 1,2 em au-dessous (#143)", () => {
    // 60 minutes entre les cours, à 1 px par minute: 44 px de bande.
    const tall = shown([course("cyber", "08:00", "09:00"), course("dev", "10:00", "20:00")], 1);
    expect(tall.band.largeDino).toBe(true);
    expect(tall.dino).toContain("size-[1.64em]");
    // 20 px de bande: une pastille, assez pour le petit dino, pas pour le grand.
    const low = shown([course("cyber", "08:00", "09:00"), course("dev", "09:45", "20:00")], 0.8);
    expect(low.band).toMatchObject({ pill: true, dino: true, largeDino: false });
    expect(low.dino).toContain("size-[1.2em]");
  });

  it("réduit la pastille à la hauteur de la bande: sans dino dès 15,6 px, rien en dessous (#156)", () => {
    // 30 minutes à 0.8 px par minute: 16 px de bande, les horaires seuls à 10,5 px.
    const low = shown([course("cyber", "08:00", "09:00"), course("dev", "09:30", "20:00")], 0.8);
    expect(low.band).toMatchObject({ pill: true, dino: false });
    expect(low.dino).toBeNull();
    // 30 minutes à 0.7 px par minute: 13 px de bande, plus basse que la plus petite pastille,
    // donc compacte (#169): sans contour, haute de son texte.
    const short = shown([course("cyber", "08:00", "09:00"), course("dev", "09:30", "20:00")], 0.7);
    expect(short.band).toMatchObject({ drawn: true, pill: true, compact: true, dino: false });
    expect(short.dino).toBeNull();
    expect(short.pill).toContain("px-[0.6em]");
    expect(short.pill).not.toContain("border-libre");
    // 30 minutes à 0.55 px par minute: 8,5 px de bande, sous les 10 px du texte, rien.
    const thin = shown([course("cyber", "08:00", "09:00"), course("dev", "09:30", "20:00")], 0.55);
    expect(thin.band).toMatchObject({ drawn: true, pill: false, compact: false });
    expect(thin.pill).toBeNull();
  });
});
