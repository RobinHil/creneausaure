import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App.tsx";
import { Dino } from "./components/Dinos.tsx";
import { SPECIES, dinoDraw } from "./lib/drawDinos.ts";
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

  it("met la colonne Cyber à gauche de Dev, sur l'axe 8:00-20:00 d'un jour sans cours du soir", () => {
    expect(html.indexOf(">Cyber</h2>")).toBeGreaterThan(-1);
    expect(html.indexOf(">Cyber</h2>")).toBeLessThan(html.indexOf(">Dev</h2>"));
    expect(html).toContain(">8:00<");
    expect(html).toContain(">20:00<");
    expect(html).not.toContain(">21:00<");
    expect(html).not.toContain(">24:00<");
    expect(html).not.toContain(">0:00<");
    const columns = html.slice(html.indexOf('aria-labelledby="classe-cyber"'));
    const dev = columns.indexOf('aria-labelledby="classe-dev"');
    expect(columns.indexOf("Réseaux avancés")).toBeLessThan(dev);
    expect(columns.indexOf("Algorithmique avancée")).toBeGreaterThan(dev);
  });

  it("ne montre que les cours du jour", () => {
    expect(html).toContain("Génie logiciel");
    expect(html).not.toContain("Investigation numérique");
  });

  it("place chaque carte selon ses horaires, salle en dernier", () => {
    const tall = card(html, "Réseaux avancés");
    expect(tall).toContain("top:0;height:95px");
    expect(tall).toContain("08:00 - 10:00");
    expect(tall).toMatch(/<span class="[^"]*font-mono[^"]*">KB-604<\/span>/);

    const medium = card(html, "Bases de données");
    expect(medium).toContain("top:142px;height:56px");
    expect(medium).toContain("10:45 - 12:00");
    // La salle vient après les horaires: la carte la masque quand elle ne tient pas (e2e/cards.spec.ts).
    expect(medium.indexOf("10:45 - 12:00")).toBeLessThan(medium.indexOf(">VJ-305<"));
  });

  it("garde les horaires d'une carte courte, sur la ligne du titre quand ils n'ont plus la leur", () => {
    const short = {
      ...snapshot,
      courses: [
        {
          uid: "court",
          classId: "dev" as const,
          title: "Point projet",
          start: "2026-12-09T12:30:00+01:00",
          end: "2026-12-09T13:25:00+01:00",
          rooms: ["VJ-012"],
          teacher: "",
          activityType: "" as const,
          graded: false,
          online: false,
          onlineUrl: "",
          description: "",
          isExam: false,
          allDay: false,
        },
        {
          uid: "tres-court",
          classId: "cyber" as const,
          title: "Accueil",
          start: "2026-12-09T08:00:00+01:00",
          end: "2026-12-09T08:30:00+01:00",
          rooms: ["KB-102"],
          teacher: "",
          activityType: "" as const,
          graded: false,
          online: false,
          onlineUrl: "",
          description: "",
          isExam: false,
          allDay: false,
        },
      ],
    };
    const page = renderToString(<App snapshot={short} clock={() => wednesday} />);
    // 55 min: 40 px, horaires sous le titre, padding réduit à 2 px
    const point = card(page, "Point projet");
    expect(point).toContain("height:40px");
    expect(point).toMatch(/py-0\.5[^>]*>.*>12:30 - 13:25<\/span>/);
    // 30 min: 18 px à l'échelle de référence, relevés aux 26 px minimum (D034), titre et
    // horaires sur une ligne
    const welcome = card(page, "Accueil");
    expect(welcome).toContain("height:26px");
    expect(welcome).toMatch(
      /<span class="flex[^"]*">.*>Accueil<\/span>.*>08:00 - 08:30<\/span><\/span>/,
    );
  });

  it("signale un examen par son étiquette en haut et un nom accessible qui la nomme après la classe", () => {
    const exam = card(html, "Partiel Cryptographie");
    expect(exam).toMatch(
      /^<li[^>]*><button[^>]*aria-label="Cyber, Partiel, Partiel Cryptographie, /,
    );
    // Mesures hors du flux, puis l'étiquette sur sa ligne, avant le titre.
    expect(exam).toMatch(
      /<span class="[^"]*self-start[^"]*">Partiel<\/span>.*Partiel Cryptographie<\/span>/,
    );
    const other = card(html, "Réseaux avancés");
    expect(other).toMatch(
      /^<li[^>]*><button[^>]*aria-label="Cyber, Réseaux avancés, 08:00 - 10:00, KB-604"/,
    );
    expect(other).not.toContain("Examen");
    expect(other).not.toContain("border-dashed");
  });

  it("met l'étiquette devant le titre d'un examen trop court pour l'avoir au-dessus", () => {
    const thursday = new Date("2026-12-10T09:00:00+01:00");
    const page = renderToString(<App snapshot={snapshot} clock={() => thursday} />);
    // QCM Bases de données, 10:15-11:00: 36 px, étiquette, titre et horaires sur une ligne
    const exam = card(page, "QCM Bases de données");
    expect(exam).toMatch(/^<li[^>]*><button[^>]*aria-label="Dev, QCM, QCM Bases de données, /);
    expect(exam).toMatch(
      /<span class="flex[^"]*"><span[^>]*>QCM<\/span> <span[^>]*>QCM Bases de données<\/span> <span[^>]*>10:15 - 11:00</,
    );
  });

  it("ouvre sur le lundi suivant un samedi ou un dimanche", () => {
    for (const now of ["2026-12-12T09:00:00+01:00", "2026-12-13T18:00:00+01:00"]) {
      const page = renderToString(<App snapshot={snapshot} clock={() => new Date(now)} />);
      expect(page).toMatch(/<h1[^>]*>lundi 14 décembre<\/h1>/);
    }
  });

  it("montre un grand dino endormi tiré au hasard un jour sans cours", () => {
    expect(html).not.toContain("Rien aujourd&#x27;hui.");
    // Tirage fixé: Créneausaure, T-Rex, Tricératops et Stégosaure en en-tête, colonnes et titre, puis le Brachiosaure.
    const page = renderToString(
      <App snapshot={{ ...snapshot, courses: [] }} clock={() => wednesday} draw={SPECIES} />,
    );
    expect(page).toMatch(/<p class="[^"]*font-titre[^"]*">Rien aujourd&#x27;hui.<\/p>/);
    expect(page).toContain("Le créneausaure fait la sieste, ni cyber ni dev n&#x27;a cours.");
    expect(page).not.toContain("<section");
    // Sans identifiants de clipPath ni sens: le dino est le même, qu'il regarde à gauche ou à droite.
    const withoutIds = (markup: string) =>
      markup
        .replace(/ (id|clip-path|data-sens|data-emplacement)="[^"]*"/g, "")
        .replace(/ ?-scale-x-100/g, "")
        .replace(/ class=""/g, "");
    const sleeping = renderToString(<Dino species="brachiosaurus" humeur="endormi" />);
    // Dans sa place à la mesure de l'écran (dino-place), sans taille fixe.
    const at = withoutIds(page).indexOf(withoutIds(sleeping));
    expect(at).toBeGreaterThan(0);
    expect(withoutIds(page).slice(0, at)).toMatch(
      /<span aria-hidden="true" class="dino-place [^"]*">$/,
    );
  });

  it("garde l'axe quand une seule des deux classes a cours", () => {
    const cyberOnly = snapshot.courses.filter((c) => c.classId === "cyber");
    const page = renderToString(
      <App snapshot={{ ...snapshot, courses: cyberOnly }} clock={() => wednesday} />,
    );
    expect(page).not.toContain("Rien aujourd&#x27;hui.");
    expect(page).toContain("Réseaux avancés");
  });

  describe("à 10:30 un jour de cours", () => {
    const page = renderToString(
      <App snapshot={snapshot} clock={() => new Date("2026-12-09T10:30:00+01:00")} />,
    );

    it("met en avant le cours en cours par un contour de 3 px et l'ombre 3px 3px 0", () => {
      const later = renderToString(
        <App snapshot={snapshot} clock={() => new Date("2026-12-09T11:00:00+01:00")} />,
      );
      const current = card(later, "Bases de données");
      expect(current).toContain('aria-current="time"');
      expect(current).toContain("border-[3px]");
      expect(current).toContain("shadow-[3px_3px_0_var(--color-encre)]");
      expect(current).not.toContain("opacity-72");
    });

    it("garde le contour tireté d'un examen en cours et ajoute l'ombre", () => {
      const current = card(page, "Partiel Cryptographie");
      expect(current).toContain('aria-current="time"');
      expect(current).toContain("border-dashed border-examen");
      expect(current).not.toContain("border-[3px]");
      expect(current).toContain("shadow-[3px_3px_0_var(--color-encre)]");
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
      // Le rose commence à 128 px, sous le liseré encre de 1 px (#111).
      expect(page).toMatch(/role="img" aria-label="Il est 10:30"[^>]*style="top:127px"/);
    });
  });

  it("ne dessine aucun marqueur hors de l'axe, qui va jusqu'à minuit un jour de cours du soir", () => {
    const evening = renderToString(
      <App snapshot={snapshot} clock={() => new Date("2026-12-16T23:15:00+01:00")} />,
    );
    expect(evening).toContain("Il est 23:15");
    // Mercredi 9: axe 8:00-20:00; mercredi 16: Veille CERT à 7:00 et Nuit de l'info jusqu'à 1:00.
    for (const now of [
      "2026-12-09T07:45:00+01:00",
      "2026-12-09T20:15:00+01:00",
      "2026-12-10T00:15:00+01:00",
    ]) {
      const page = renderToString(<App snapshot={snapshot} clock={() => new Date(now)} />);
      expect(page).not.toContain("Il est ");
      expect(page).not.toContain("bg-rose");
    }
  });

  it("donne au dino d'en-tête l'humeur du jour affiché, sans animation", () => {
    // Le tirage injecté met le T-rex en tête: sourcil s'il est inquiet, reflets blancs s'il a les yeux ouverts.
    const headerDino = (data: Snapshot, now: Date) => {
      const page = renderToString(
        <App snapshot={data} clock={() => now} draw={dinoDraw(() => 0)} />,
      );
      const header = page.slice(page.indexOf("<header"), page.indexOf("</header>"));
      const dino = header.slice(header.indexOf('<svg viewBox="0 0 124 100"'));
      return dino.slice(0, dino.indexOf("</svg>"));
    };
    const brow = 'd="M92 13 L100 10"';
    const openEye = /<circle[^>]*fill="#fff"/;
    // Mercredi 9: Partiel Cryptographie; lundi 7: cours sans examen; mercredi 9 vidé: aucun cours.
    const exam = headerDino(snapshot, wednesday);
    const plain = headerDino(snapshot, new Date("2026-12-07T10:00:00+01:00"));
    const empty = headerDino(
      { ...snapshot, courses: snapshot.courses.filter((c) => !c.start.startsWith("2026-12-09")) },
      wednesday,
    );
    expect(exam).toContain(brow);
    expect(exam).toMatch(openEye);
    expect(plain).not.toContain(brow);
    expect(plain).toMatch(openEye);
    expect(empty).not.toContain(brow);
    expect(empty).not.toMatch(openEye);
    for (const dino of [exam, plain, empty]) expect(dino).not.toMatch(/transition|animate/);
  });

  it("pose les dinos du tirage injecté, décoratifs, sur la vue jour", () => {
    const render = () =>
      renderToString(
        <App snapshot={snapshot} clock={() => wednesday} draw={dinoDraw(() => 0)} facing={4} />,
      );
    const page = render();
    expect(page).toBe(render());
    // Sens tiré par emplacement: des dinos des deux côtés, à une même graine comme à une autre.
    const mirrored = (html: string) =>
      html.match(/<svg viewBox="0 0 (?!24 24)[^"]*"[^>]*-scale-x-100/g);
    expect(mirrored(page)?.length).toBeGreaterThan(0);
    expect(mirrored(page)!.length).toBeLessThan(
      (page.match(/<svg viewBox="0 0 (?!24 24)/g) ?? []).length,
    );
    expect(
      mirrored(
        renderToString(
          <App snapshot={snapshot} clock={() => wednesday} draw={dinoDraw(() => 0)} facing={5} />,
        ),
      ),
    ).not.toEqual(mirrored(page));
    // Têtes de colonnes, deux pastilles et marqueur; l'en-tête dépend de la largeur.
    const dinos = page.match(/<svg viewBox="0 0 (?!24 24)[^"]*"[^>]*>/g) ?? [];
    expect(dinos.length).toBeGreaterThanOrEqual(5);
    for (const dino of dinos) expect(dino).toContain('aria-hidden="true"');
  });

  describe("bandeau des données périmées", () => {
    // generatedAt du snapshot de démonstration: 9 décembre à 00:31, plus 36 heures.
    const limit = new Date("2026-12-10T12:31:00+01:00");
    const at = (now: Date) => renderToString(<App snapshot={snapshot} clock={() => now} />);

    it("ne s'affiche pas à 36 heures pile", () => {
      const page = at(limit);
      expect(page).not.toContain('role="status"');
      expect(page).not.toContain("Zeus boude");
    });

    it("s'annonce sous l'en-tête au-delà de 36 heures, avec la date et un dino inquiet", () => {
      const page = at(new Date(limit.getTime() + 60_000));
      const start = page.lastIndexOf("<div", page.indexOf('role="status"'));
      const banner = page.slice(start, page.indexOf("</div>", page.indexOf("Zeus boude")));
      expect(page.indexOf("</header>")).toBeLessThan(start);
      expect(start).toBeLessThan(page.indexOf("<main"));
      expect(banner).toContain("bg-alerte");
      expect(banner).toContain("text-alerte-encre");
      expect(banner).toContain("Données du 9 déc. à 00:31: Zeus boude peut-être.");
      // Dino tiré, décoratif et inquiet: le même dessin qu'une des espèces en humeur inquiète.
      const withoutIds = (html: string) =>
        html
          .replace(/ (id|clip-path|data-sens|data-emplacement)="[^"]*"/g, "")
          .replace(/ ?-scale-x-100/g, "")
          .replace(/ class=""/g, "");
      const dino = withoutIds(banner.slice(banner.indexOf("<svg"), banner.indexOf("</svg>") + 6));
      expect(dino).toContain('aria-hidden="true"');
      const worried = SPECIES.map((species) =>
        withoutIds(
          renderToString(
            <Dino species={species} humeur="inquiet" className="size-[30px] shrink-0" />,
          ),
        ),
      );
      expect(worried).toContain(dino);
    });
  });

  it("montre le bandeau et l'axe, sans état vide, un jour qui n'a qu'une période", () => {
    const holiday = {
      ...snapshot,
      courses: [
        {
          uid: "ferie",
          classId: "cyber" as const,
          title: "Férié",
          start: "2026-12-09T00:00:00+01:00",
          end: "2026-12-09T23:30:00+01:00",
          rooms: [],
          teacher: "",
          activityType: "" as const,
          graded: false,
          online: false,
          onlineUrl: "",
          description: "",
          isExam: false,
          allDay: true,
        },
      ],
    };
    const page = renderToString(<App snapshot={holiday} clock={() => wednesday} />);
    expect(page).toContain('aria-label="Cyber, Férié, toute la journée"');
    expect(page).not.toContain("Rien aujourd&#x27;hui.");
    expect(page).not.toContain("Rien aujourd'hui.");
    expect(page).not.toContain("Créneaux libres communs");
    expect(page).toContain(">8:00<");
  });
});
