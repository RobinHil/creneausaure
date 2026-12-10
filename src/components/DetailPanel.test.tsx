import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Course } from "../lib/snapshot.ts";
import DetailPanel from "./DetailPanel.tsx";

const exam: Course = {
  uid: "partiel",
  classId: "cyber",
  title: "Partiel Cryptographie",
  start: "2026-12-09T10:15:00+01:00",
  end: "2026-12-09T12:15:00+01:00",
  room: "Amphi 4",
  teacher: "Ada Lovelace",
  description: "Partiel sur table.\nCalculatrice interdite.",
  isExam: true,
  allDay: false,
};

const render = (course: Course) =>
  renderToString(<DetailPanel course={course} onClose={() => {}} />);

describe("DetailPanel", () => {
  it("montre classe, matière, horaires, salle en Space Mono, enseignant, description et Examen", () => {
    const html = render(exam);
    expect(html).toMatch(
      /<dialog[^>]*aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1"[^>]*>Partiel Cryptographie<\/h2>/,
    );
    expect(html).toContain(">Cyber</span>");
    expect(html).toContain(">Examen</span>");
    expect(html).toContain("Mercredi 9 décembre, 10:15 - 12:15");
    expect(html).toMatch(/<p class="[^"]*font-mono[^"]*">[\s\S]*?<span[^>]*>Amphi 4<\/span><\/p>/);
    expect(html).toContain(">Ada Lovelace</span>");
    // Description brute, sauts de ligne conservés à l'affichage
    expect(html).toContain("Partiel sur table.\nCalculatrice interdite.");
    expect(html).toContain('aria-label="Fermer"');
    expect(html).toContain(">Fermer</button>");
  });

  it("masque les lignes de salle, d'enseignant et de description absentes", () => {
    const html = render({ ...exam, room: "", teacher: "", description: "", isExam: false });
    expect(html.match(/<p /g)).toHaveLength(1);
    expect(html).not.toContain("font-mono");
    expect(html).not.toContain(">Examen<");
  });

  it("garde l'enseignant quand seule la salle manque", () => {
    const html = render({ ...exam, room: "" });
    expect(html).not.toContain("font-mono");
    expect(html).toContain(">Ada Lovelace</span>");
  });

  it("garde la salle quand seul l'enseignant manque", () => {
    const html = render({ ...exam, teacher: "" });
    expect(html).toContain(">Amphi 4</span>");
    expect(html).not.toContain("Ada Lovelace");
  });

  it("montre les jours et la description d'une période, sous un titre lisible", () => {
    const html = render({
      ...exam,
      title: "ENTREPRISE",
      start: "2026-11-30T00:00:00+01:00",
      end: "2026-12-04T22:45:00+01:00",
      room: "",
      teacher: "",
      description: "Alternance.",
      isExam: false,
      allDay: true,
    });
    expect(html).toMatch(/<h2[^>]*>En entreprise<\/h2>/);
    expect(html).toContain("Du lundi 30 novembre au vendredi 4 décembre");
    expect(html).toContain(">Alternance.</span>");
  });
});
