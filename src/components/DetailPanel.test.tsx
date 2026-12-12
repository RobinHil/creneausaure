import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCourses } from "../lib/ics.ts";
import { SharedCourses } from "../lib/sharedCourses.ts";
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
  it("montre classe, étiquette, matière, horaires et durée, salle en Space Mono, enseignant et description", () => {
    const html = render(exam);
    expect(html).toMatch(
      /<dialog[^>]*aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1"[^>]*>Partiel Cryptographie<\/h2>/,
    );
    expect(html).toContain(">Cyber</span>");
    expect(html).toMatch(/<span class="[^"]*bg-examen[^"]*">Partiel<\/span>/);
    expect(html).toContain(">Épreuve, d&#x27;après l&#x27;intitulé</span>");
    expect(html).toContain(`Mercredi 9 décembre, 10:15 - 12:15 (2${String.fromCharCode(0xa0)}h)`);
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

  it("masque les lignes de salle, d'enseignant, de description et d'examen absentes", () => {
    const html = render({ ...exam, rooms: [], teacher: "", description: "", isExam: false });
    expect(html.match(/<p /g)).toHaveLength(1);
    expect(html).not.toContain("font-mono");
    expect(html).not.toContain("bg-examen");
    expect(html).not.toContain("Épreuve");
    expect(html).not.toContain("Cours commun");
  });

  it("dit l'examen repéré dans la description, et l'activité notée par son type seul", () => {
    const fromDescription = { ...exam, title: "Réseaux", description: "QCM en début de séance" };
    expect(render(fromDescription)).toContain(">Épreuve, d&#x27;après la description</span>");
    const graded = render({
      ...exam,
      title: "Réseaux",
      description: "TD Noté",
      activityType: "TD",
      graded: true,
    });
    expect(graded).toMatch(/bg-examen[^"]*">TD noté<\/span>/);
    expect(graded).toContain(">TD noté</span></p>");
    expect(graded).not.toContain("Épreuve");
  });

  it("nomme les autres classes d'un cours commun", () => {
    const html = renderToString(
      <SharedCourses value={new Map([[exam.uid, ["cyber", "dev"]]])}>
        <DetailPanel course={exam} onClose={() => {}} />
      </SharedCourses>,
    );
    expect(html).toContain(">Cours commun avec Dev</span>");
  });

  it("affiche chaque champ lu par ics.ts, ou dit pourquoi il ne l'est pas", () => {
    // Un VEVENT où chaque champ lu a une valeur, même ceux que Zeus ne donne pas (enseignant).
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Test//FR",
      "BEGIN:VEVENT",
      "CLASS:PUBLIC",
      "DESCRIPTION:TP Noté\\nCalculatrice interdite",
      "DTEND:20261209T110000Z",
      "DTSTAMP:20261209T000000Z",
      "DTSTART:20261209T090000Z",
      "LOCATION:SA103 (salle 3)\\, SB 12 - SB302",
      'ORGANIZER;CN="Ada Lovelace":mailto:ada@test',
      "SEQUENCE:0",
      "SUMMARY:Partiel Réseaux",
      "UID:complet@test",
      "URL:https://teams.microsoft.com/meet/0000000000000?p=Complet",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    const [course] = parseCourses(
      ics,
      "cyber",
      new Date("2026-11-29T23:00:00Z"),
      new Date("2026-12-20T23:00:00Z"),
    );
    const html = renderToString(
      <SharedCourses value={new Map([[course!.uid, ["cyber", "dev"]]])}>
        <DetailPanel course={course!} onClose={() => {}} />
      </SharedCourses>,
    );
    // Texte attendu dans le détail pour chaque champ du cours; une liste vide dit pourquoi.
    // CLASS (toujours PUBLIC), SEQUENCE (toujours 0) et DTSTAMP (heure de génération du flux,
    // celle de la mention "mis à jour" de l'en-tête) ne sont pas lus (docs/ZEUS-ICS.md).
    const shown: Record<keyof Course, string[]> = {
      // Identifiant technique, sans sens pour un humain; il relie les copies d'un cours commun.
      uid: [],
      classId: [">Cyber</span>", ">Cours commun avec Dev</span>"],
      title: [">Partiel Réseaux</h2>"],
      start: ["Mercredi 9 décembre, 10:00 - "],
      end: [` - 12:00 (2${String.fromCharCode(0xa0)}h)`],
      rooms: [">SA103 (salle 3)\nSB 12 - SB302</span>"],
      teacher: [">Ada Lovelace</span>"],
      activityType: [">TP noté</span></p>"],
      graded: [">TP noté</span></p>"],
      online: [">Distanciel</span>"],
      onlineUrl: ['href="https://teams.microsoft.com/meet/0000000000000?p=Complet"'],
      // La description entière, sauts de ligne compris, même quand elle commence par le type.
      description: [">TP Noté\nCalculatrice interdite</span>"],
      isExam: [">Partiel</span>", "Épreuve, d&#x27;après l&#x27;intitulé"],
      // Un cours en heures: horaires et durée; une période, ses jours (test plus bas).
      allDay: ["(2"],
    };
    expect(Object.keys(shown).sort()).toEqual(Object.keys(course!).sort());
    for (const [field, texts] of Object.entries(shown)) {
      for (const text of texts) expect(html, field).toContain(text);
    }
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
