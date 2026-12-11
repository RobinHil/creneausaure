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
  rooms: ["Amphi 4"],
  teacher: "Ada Lovelace",
  activityType: "",
  graded: false,
  online: false,
  onlineUrl: "",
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

  it("sous 64rem, une poignée déplie la feuille; à côté de la grille, il n'y en a pas", () => {
    expect(render(exam)).toContain('aria-label="Déplier le détail"');
    const beside = renderToString(<DetailPanel course={exam} onClose={() => {}} besideGrid />);
    expect(beside).not.toContain("le détail");
  });

  it("prépare une zone d'annonce vide: le titre n'y entre qu'au changement de cours", () => {
    expect(render(exam)).toContain('<div aria-live="polite" class="sr-only"></div>');
  });

  it("masque les lignes de salle, d'enseignant et de description absentes", () => {
    const html = render({ ...exam, rooms: [], teacher: "", description: "", isExam: false });
    expect(html.match(/<p /g)).toHaveLength(1);
    expect(html).not.toContain("font-mono");
    expect(html).not.toContain(">Examen<");
  });

  it("garde l'enseignant quand seule la salle manque", () => {
    const html = render({ ...exam, rooms: [] });
    expect(html).not.toContain("font-mono");
    expect(html).toContain(">Ada Lovelace</span>");
  });

  it("garde la salle quand seul l'enseignant manque", () => {
    const html = render({ ...exam, teacher: "" });
    expect(html).toContain(">Amphi 4</span>");
    expect(html).not.toContain("Ada Lovelace");
  });

  it("montre une salle par ligne", () => {
    const html = render({ ...exam, rooms: ["SA103 (salle 3)", "SA104 (salle 4)"] });
    expect(html).toContain(">SA103 (salle 3)\nSA104 (salle 4)</span>");
  });

  it("montre le type d'activité noté, sans répéter une description qui le dit déjà", () => {
    const tp = { ...exam, isExam: false, activityType: "TP", graded: true } as const;
    expect(render({ ...tp, description: "TP Noté" })).toContain(">TP noté</span>");
    expect(render({ ...tp, description: "TP Noté" })).not.toContain("TP Noté");
    expect(render({ ...tp, description: "Délégués" })).toContain(">Délégués</span>");
  });

  it("montre le distanciel et un lien Teams qui s'ouvre dans un nouvel onglet", () => {
    const url = "https://teams.microsoft.com/meet/0000000000000?p=Anonyme";
    const html = render({ ...exam, rooms: [], online: true, onlineUrl: url });
    expect(html).toContain(">Distanciel</span>");
    expect(html).toMatch(
      /<a href="https:\/\/teams\.microsoft\.com\/meet\/0000000000000\?p=Anonyme" target="_blank" rel="noopener noreferrer"[^>]*>[\s\S]*>Rejoindre sur Teams<\/span><\/a>/,
    );
  });

  it("ne rend pas cliquable un lien hors de Teams ou en http", () => {
    for (const url of ["https://example.test/visio", "http://teams.microsoft.com/meet/0"]) {
      const html = render({ ...exam, rooms: [], online: true, onlineUrl: url });
      expect(html).toContain(">Distanciel</span>");
      expect(html).not.toContain("<a ");
      expect(html).not.toContain(url);
    }
  });

  it("montre les jours et la description d'une période, sous un titre lisible", () => {
    const html = render({
      ...exam,
      title: "ENTREPRISE",
      start: "2026-11-30T00:00:00+01:00",
      end: "2026-12-04T22:45:00+01:00",
      rooms: [],
      teacher: "",
      activityType: "",
      graded: false,
      online: false,
      onlineUrl: "",
      description: "Alternance.",
      isExam: false,
      allDay: true,
    });
    expect(html).toMatch(/<h2[^>]*>En entreprise<\/h2>/);
    expect(html).toContain("Du lundi 30 novembre au vendredi 4 décembre");
    expect(html).toContain(">Alternance.</span>");
  });
});
