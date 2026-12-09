import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App.tsx";
import demo from "./data/demo-snapshot.json" with { type: "json" };
import type { Snapshot } from "./lib/snapshot.ts";

const snapshot = demo as Snapshot;
const wednesday = new Date("2026-12-09T10:00:00+01:00");

/** Carte rendue de ce cours, de la balise <li> à sa fermeture. */
function card(html: string, title: string): string {
  const end = html.indexOf(title);
  const start = html.lastIndexOf("<li", end);
  return html.slice(start, html.indexOf("</li>", end));
}

describe("App", () => {
  const html = renderToString(<App snapshot={snapshot} clock={() => wednesday} />);

  it("montre le jour et la mise à jour tirée de generatedAt", () => {
    expect(html).toMatch(/<h1[^>]*>mercredi 9 décembre<\/h1>/);
    expect(html).toContain("mis à jour le 9 déc. à 00:31");
  });

  it("met la colonne Cyber à gauche de Dev, sur l'axe 8:00-20:00", () => {
    expect(html.indexOf(">Cyber</h2>")).toBeGreaterThan(-1);
    expect(html.indexOf(">Cyber</h2>")).toBeLessThan(html.indexOf(">Dev</h2>"));
    expect(html).toContain(">8:00<");
    expect(html).toContain(">20:00<");
    expect(html).not.toContain(">21:00<");
    const columns = html.slice(html.indexOf('aria-labelledby="classe-cyber"'));
    const dev = columns.indexOf('aria-labelledby="classe-dev"');
    expect(columns.indexOf("Réseaux avancés")).toBeLessThan(dev);
    expect(columns.indexOf("Algorithmique avancée")).toBeGreaterThan(dev);
  });

  it("ne montre que les cours du jour", () => {
    expect(html).toContain("Génie logiciel");
    expect(html).not.toContain("Investigation numérique");
  });

  it("place chaque carte selon ses horaires et n'affiche que ce qui tient", () => {
    const tall = card(html, "Réseaux avancés");
    expect(tall).toContain("top:0;height:100px");
    expect(tall).toContain("08:00 - 10:00");
    expect(tall).toMatch(/<span class="[^"]*font-mono[^"]*">KB-604<\/span>/);

    const medium = card(html, "Bases de données");
    expect(medium).toContain("top:142px;height:62px");
    expect(medium).toContain("10:45 - 12:00");
    expect(medium).not.toContain("VJ-305");
  });

  it("masque les horaires d'une carte de 44 px ou moins", () => {
    const short = {
      ...snapshot,
      courses: [
        {
          uid: "court",
          classId: "dev" as const,
          title: "Point projet",
          start: "2026-12-09T12:30:00+01:00",
          end: "2026-12-09T13:25:00+01:00",
          room: "VJ-012",
          teacher: "",
          description: "",
        },
        {
          uid: "tres-court",
          classId: "cyber" as const,
          title: "Accueil",
          start: "2026-12-09T08:00:00+01:00",
          end: "2026-12-09T08:50:00+01:00",
          room: "KB-102",
          teacher: "",
          description: "",
        },
      ],
    };
    const page = renderToString(<App snapshot={short} clock={() => wednesday} />);
    // 55 min: 44.3 px arrondi à 44, pas assez pour les horaires
    expect(card(page, "Point projet")).toContain("height:44px");
    expect(card(page, "Point projet")).not.toContain("12:30");
    expect(card(page, "Accueil")).not.toContain("08:00");
  });

  it("ouvre sur le lundi suivant un samedi ou un dimanche", () => {
    for (const now of ["2026-12-12T09:00:00+01:00", "2026-12-13T18:00:00+01:00"]) {
      const page = renderToString(<App snapshot={snapshot} clock={() => new Date(now)} />);
      expect(page).toMatch(/<h1[^>]*>lundi 14 décembre<\/h1>/);
    }
  });

  it("indique un jour sans cours par un texte simple", () => {
    expect(html).not.toContain("Aucun cours ce jour-là.");
    const page = renderToString(
      <App snapshot={{ ...snapshot, courses: [] }} clock={() => wednesday} />,
    );
    expect(page).toContain("Aucun cours ce jour-là.");
    expect(page).not.toContain("<section");
  });

  describe("à 10:30 un jour de cours", () => {
    const page = renderToString(
      <App snapshot={snapshot} clock={() => new Date("2026-12-09T10:30:00+01:00")} />,
    );

    it("met en avant le cours en cours par un contour de 3 px et l'ombre 3px 3px 0", () => {
      const current = card(page, "Partiel Cryptographie");
      expect(current).toContain('aria-current="time"');
      expect(current).toContain("border-[3px]");
      expect(current).toContain("shadow-[3px_3px_0_var(--color-encre)]");
      expect(current).not.toContain("opacity-72");
      expect(page.match(/aria-current="time"/g)).toHaveLength(1);
    });

    it("estompe les cours terminés et garde leurs horaires en encre", () => {
      // Algorithmique avancée finit à 10:30: elle est terminée.
      for (const title of ["Réseaux avancés", "Algorithmique avancée"]) {
        const past = card(page, title);
        expect(past).toContain("opacity-72");
        expect(past).toMatch(/<span class="[^"]*\btext-encre\b[^"]*">\d\d:\d\d - /);
        expect(past).not.toContain("aria-current");
      }
      const upcoming = card(page, "Génie logiciel");
      expect(upcoming).not.toContain("opacity-72");
      expect(upcoming).toContain("text-encre-douce");
    });

    it("trace la ligne de l'heure à 10:30", () => {
      expect(page).toMatch(/role="img" aria-label="Il est 10:30"[^>]*style="top:128px"/);
    });
  });

  it("ne dessine aucun marqueur avant 8:00 ni après 20:00", () => {
    for (const now of ["2026-12-09T07:45:00+01:00", "2026-12-09T20:15:00+01:00"]) {
      const page = renderToString(<App snapshot={snapshot} clock={() => new Date(now)} />);
      expect(page).not.toContain("Il est ");
      expect(page).not.toContain("bg-rose");
    }
  });
});
