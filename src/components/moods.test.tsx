import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BASE_AXIS } from "../lib/dayLayout.ts";
import { freeBands } from "../lib/freeSlots.ts";
import { type Mood } from "../lib/mood.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import ClassToggle from "./ClassToggle.tsx";
import DetailPanel from "./DetailPanel.tsx";
import { DinoPlace } from "./DinoSpots.tsx";
import DinoSpots from "./DinoSpots.tsx";
import EmptyState from "./EmptyState.tsx";
import FreeBand from "./FreeBand.tsx";
import Header from "./Header.tsx";
import LoadingScreen from "./LoadingScreen.tsx";
import NowMarker from "./NowMarker.tsx";
import StaleBanner from "./StaleBanner.tsx";

// Humeur de chaque emplacement de dino (D050, #143): triste dans le détail d'un cours, content
// sur tout créneau libre, et les autres emplacements gardent la leur. `data-humeur` est posé
// sur le SVG de chaque dino.
const moods = (html: string): Mood[] =>
  [...html.matchAll(/data-humeur="([^"]+)"/g)].map((m) => m[1] as Mood);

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

describe("humeur de chaque emplacement", () => {
  it("détail d'un cours, feuille: la pastille de classe et la place sous Fermer sont tristes", () => {
    const html = renderToString(
      <DetailPanel
        course={course("cyber", "10:00", "12:00")}
        onClose={() => {}}
        dino="trex"
        roomDino="triceratops"
      />,
    );
    expect(moods(html)).toEqual(["triste", "triste"]);
  });

  it("créneau libre: la pastille porte un dino content, grand ou petit", () => {
    const courses = [course("cyber", "08:00", "09:00"), course("dev", "09:45", "20:00")];
    for (const scale of [1, 0.8]) {
      const [band] = freeBands(courses, "2026-12-09", scale, BASE_AXIS);
      expect(band!.dino).toBe(true);
      const html = renderToString(<FreeBand band={band!} axis={BASE_AXIS} dino="trex" />);
      // Une pastille visible et ses trois copies mesurées: tous contents.
      expect(moods(html).length).toBeGreaterThan(0);
      expect(new Set(moods(html))).toEqual(new Set(["content"]));
    }
  });

  it("place libre de l'axe: contente", () => {
    const html = renderToString(
      <DinoSpots
        spots={[
          { key: "a", top: 0, height: 80, column: "both" },
          { key: "b", top: 100, height: 14, column: 0 },
        ]}
        dinos={["trex", "triceratops"]}
        max={140}
      />,
    );
    expect(moods(html)).toEqual(["content", "content"]);
  });

  it("les autres emplacements gardent leur humeur", () => {
    expect(moods(renderToString(<NowMarker top={10} now={new Date()} dino="trex" />))).toEqual([
      "content",
    ]);
    expect(moods(renderToString(<StaleBanner updatedOn="7 déc." dino="trex" />))).toEqual([
      "inquiet",
    ]);
    expect(moods(renderToString(<EmptyState dino="trex" />))).toEqual(["endormi"]);
    const toggle = renderToString(
      <ClassToggle schoolClass={CLASSES[0]!} filter={null} onToggle={() => {}} dino="trex" />,
    );
    expect(moods(toggle)).toEqual(["content"]);
  });

  it("en-tête: l'humeur reçue, suivant la règle de moodOf", () => {
    for (const mood of ["content", "inquiet", "endormi"] as const) {
      const html = renderToString(
        <Header
          title="mercredi 9 décembre"
          updatedAt="9 déc. à 00:31"
          hasPrevious
          hasNext
          onStep={() => {}}
          week={1}
          onSelectWeek={() => {}}
          view="day"
          onSelectView={() => {}}
          theme="system"
          onSelectTheme={() => {}}
          freeBands
          onToggleFreeBands={() => {}}
          dinoPlus
          onToggleDinoPlus={() => {}}
          dino="trex"
          mood={mood}
        />,
      );
      expect(moods(html)).toContain(mood);
    }
  });

  it("attente: les sept dinos sont contents, marge de la vue jour: contente", () => {
    expect(new Set(moods(renderToString(<LoadingScreen />)))).toEqual(new Set(["content"]));
    expect(moods(renderToString(<DinoPlace species="trex" slot="margin-0" />))).toEqual([
      "content",
    ]);
  });
});
