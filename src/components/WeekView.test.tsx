import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import demo from "../data/demo-snapshot.json" with { type: "json" };
import type { Snapshot } from "../lib/snapshot.ts";
import { weekDays } from "../lib/week.ts";
import WeekView from "./WeekView.tsx";

const { courses } = demo as Snapshot;

function render(
  now: string,
  date = now.slice(0, 10),
  freeBands = true,
  axis = { start: 8, end: 24 },
) {
  return renderToString(
    <WeekView
      days={weekDays(date, courses)}
      courses={courses}
      now={new Date(now)}
      onOpenCourse={() => {}}
      pxPerMinute={0.98}
      axis={axis}
      freeBands={freeBands}
    />,
  );
}

/** Colonne rendue d'un jour, de sa balise <section> à sa fermeture. */
function day(html: string, label: string): string {
  const start = html.indexOf(`<section aria-label="${label}"`);
  return start === -1 ? "" : html.slice(start, html.indexOf("</section>", start));
}

describe("WeekView", () => {
  const html = render("2026-12-09T10:30:00+01:00");

  it("montre lundi à samedi quand le samedi a cours, chaque jour avec Cyber puis Dev", () => {
    for (const head of [
      "Lundi 7",
      "Mardi 8",
      "Mercredi 9",
      "Jeudi 10",
      "Vendredi 11",
      "Samedi 12",
    ]) {
      expect(html).toContain(`>${head}</span>`);
    }
    expect(html).toContain("repeat(6, minmax(0, 1fr))");
    const wednesday = day(html, "mercredi 9 décembre");
    const dev = wednesday.indexOf('aria-label="Dev"');
    expect(wednesday.indexOf('aria-label="Cyber"')).toBeLessThan(dev);
    expect(wednesday.indexOf("Réseaux avancés")).toBeLessThan(dev);
    expect(wednesday.indexOf("Algorithmique avancée")).toBeGreaterThan(dev);
    expect(day(html, "samedi 12 décembre")).toContain("Challenge CTF");
  });

  it("n'a pas de colonne du samedi sans cours ce jour-là", () => {
    const next = render("2026-12-16T10:00:00+01:00");
    expect(next).toContain("repeat(5, minmax(0, 1fr))");
    expect(next).not.toContain(">Samedi 19<");
    expect(day(next, "samedi 19 décembre")).toBe("");
  });

  it("place les cours à l'échelle mesurée, ici 0.98 px par minute, sur l'axe 8:00-00:00", () => {
    // Hauteur laissée au CSS: l'axe prend la place que lui laisse l'écran.
    expect(html).toContain('class="relative min-h-0 flex-1 landscape:min-h-[432px]"');
    expect(html).not.toMatch(/style="height:\d+px"/);
    expect(html).toContain(">8:00<");
    expect(html).toContain(">00:00<");
    // Réseaux avancés, 8:00-10:00: 118 px moins l'espace de 8 px
    expect(day(html, "mercredi 9 décembre")).toMatch(
      /<li class="absolute inset-x-0" style="top:0;height:110px"><button[^>]*aria-label="Cyber, Réseaux avancés/,
    );
  });

  it("estompe vers le bas de l'axe un cours fini après minuit", () => {
    // Axe de la semaine (axisFor): de 7:00, heure pleine avant Veille CERT, à minuit.
    const wednesday = day(
      render("2026-12-16T10:00:00+01:00", "2026-12-16", true, { start: 7, end: 24 }),
      "mercredi 16 décembre",
    );
    const button = (title: string) => {
      const label = wednesday.indexOf(`aria-label="${title}`);
      return wednesday.slice(wednesday.lastIndexOf("<button", label), label);
    };
    // Veille CERT, 07:00-09:00, dans l'axe; Nuit de l'info, 21:00-01:00: rognée à minuit.
    expect(button("Cyber, Veille CERT")).not.toContain("mask-image");
    expect(button("Dev, Nuit de l&#x27;info")).toContain(
      "mask-image:linear-gradient(#000 0, #000 calc(100% - 24px), transparent 100%)",
    );
    expect(button("Dev, Compilation")).not.toContain("mask-image");
    // Le texte garde ses horaires réels.
    expect(wednesday).toContain("21:00 - 01:00");
  });

  it("met la tête du jour courant en encre plein et la ligne de l'heure sur ce seul jour", () => {
    expect(html.match(/bg-encre text-fond/g)).toHaveLength(1);
    expect(html).toMatch(/bg-encre text-fond[^>]*><span[^>]*>Mercredi 9</);
    expect(html.match(/role="img" aria-label="Il est 10:30"/g)).toHaveLength(1);
    // 10:30: 150 min à 0.98 px, moins la moitié du rose et le liseré de 1 px
    expect(day(html, "mercredi 9 décembre")).toMatch(/aria-label="Il est 10:30"[^>]*top:145px/);
    expect(day(html, "jeudi 10 décembre")).not.toContain("Il est");
  });

  it("une autre semaine n'a ni jour courant ni ligne de l'heure", () => {
    const next = render("2026-12-09T10:30:00+01:00", "2026-12-16");
    expect(next).not.toContain("bg-encre text-fond");
    expect(next).not.toContain("Il est ");
  });

  it("donne à chaque jour ses bandes, la pastille d'un créneau court ne restant que s'il ouvre ou ferme la journée", () => {
    const monday = day(html, "lundi 7 décembre");
    // Lundi 7: 8:00-8:30 (30 min qui ouvrent la journée, avec pastille, D058), 12:15-13:30 et 17:00-00:00, sur l'axe étendu à minuit
    expect(monday.match(/Créneau libre commun, /g)).toHaveLength(3);
    expect(monday).toContain("Créneau libre commun, 08:00 - 08:30");
    expect(monday).toContain(">08:00 - 08:30<");
    expect(monday).toContain(">12:15 - 13:30<");
    expect(monday).toContain(">17:00 - 00:00<");
    expect(html).not.toContain("Libres ensemble");
    expect(day(html, "vendredi 11 décembre")).toContain(">15:30 - 00:00<");
  });

  it("masque les bandes de chaque jour quand les créneaux libres sont masqués (#70)", () => {
    const lists = (markup: string) =>
      [...markup.matchAll(/<ul aria-label="Créneaux libres communs" class="([^"]*)"/g)].map(
        ([, className]) => className.split(" "),
      );
    expect(lists(html).length).toBeGreaterThan(0);
    for (const classes of lists(html)) expect(classes).not.toContain("invisible");
    const hidden = lists(render("2026-12-09T10:30:00+01:00", undefined, false));
    expect(hidden).toHaveLength(lists(html).length);
    for (const classes of hidden)
      expect(classes).toEqual(expect.arrayContaining(["invisible", "opacity-0"]));
  });

  it("met le bandeau de la période cyber sur chaque jour couvert, sans cacher les cours dev", () => {
    const previous = render("2026-12-09T10:30:00+01:00", "2026-12-02");
    const banners = previous.match(/aria-label="Cyber, En entreprise, toute la journée"/g);
    expect(banners).toHaveLength(5);
    for (const date of ["lundi 30 novembre", "vendredi 4 décembre"]) {
      expect(previous).toContain(`aria-label="Toute la journée, ${date}"`);
    }
    // Les cours dev restent sur l'axe, mais aucun créneau libre ne s'affiche
    expect(day(previous, "mercredi 2 décembre")).toContain("Dev, Compilation");
    expect(day(previous, "lundi 30 novembre")).toContain("Cyber, Droit du numérique");
    expect(previous).not.toContain("Créneau libre commun");
    // Une semaine sans période n'a pas de rangée de bandeaux
    expect(html).not.toContain("Toute la journée");
  });

  it("écrit l'étiquette d'examen à la verticale dans la voie étroite d'un cours parallèle", () => {
    const thursday = courses.filter(
      (c) => c.start.startsWith("2026-12-10") && c.classId === "cyber",
    );
    const exam = { ...thursday.find((c) => c.title === "Analyse de malware")!, isExam: true };
    const parallel = renderToString(
      <WeekView
        days={weekDays("2026-12-10", courses)}
        courses={[...courses.filter((c) => c.uid !== exam.uid), exam]}
        now={new Date("2026-12-10T08:00:00+01:00")}
        onOpenCourse={() => {}}
        pxPerMinute={0.98}
        axis={{ start: 8, end: 24 }}
      />,
    );
    const cyber = day(parallel, "jeudi 10 décembre").split('aria-label="Dev"')[0]!;
    // Contour tireté rouge, "Examen" (étiquette à défaut) dans le nom accessible et en tête de
    // la colonne du titre, son padding sur l'axe du texte.
    expect(cyber).toMatch(
      /border-dashed border-examen[^>]*aria-label="Cyber, Examen, Analyse de malware/,
    );
    expect(cyber).toMatch(/<span class="[^"]*px-px py-1\.5[^"]*">Examen<\/span>/);
  });

  describe("filtre de classe sans objet", () => {
    const base = courses[0]!;
    const lesson = (uid: string, classId: "cyber" | "dev", day: string, title: string) => ({
      ...base,
      uid,
      classId,
      title,
      start: `${day}T08:00:00+01:00`,
      end: `${day}T10:00:00+01:00`,
      allDay: false,
      isExam: false,
    });
    // Lundi: mêmes cours; mardi: cours différents; mercredi: aucun.
    const own = [
      lesson("commun", "cyber", "2026-12-07", "Commun"),
      lesson("commun", "dev", "2026-12-07", "Commun"),
      lesson("c", "cyber", "2026-12-08", "Seulement cyber"),
      lesson("d", "dev", "2026-12-08", "Seulement dev"),
    ];
    const renderFiltered = () =>
      renderToString(
        <WeekView
          days={["2026-12-07", "2026-12-08", "2026-12-09"]}
          courses={own}
          now={new Date("2026-12-14T10:00:00+01:00")}
          onOpenCourse={() => {}}
          pxPerMinute={0.98}
          axis={{ start: 8, end: 20 }}
          classFilter="cyber"
        />,
      );

    it("ne filtre pas un jour sans objet et grise ses têtes", () => {
      const html = renderFiltered();
      // Lundi (mêmes cours) et mercredi (vide): les deux colonnes; mardi: Cyber seul.
      expect(day(html, "lundi 7 décembre").match(/<ol/g)).toHaveLength(2);
      expect(day(html, "mardi 8 décembre").match(/<ol/g)).toHaveLength(1);
      expect(day(html, "mardi 8 décembre")).not.toContain("Seulement dev");
      expect(day(html, "mercredi 9 décembre").match(/<ol/g)).toHaveLength(2);
      expect(html.match(/aria-disabled="true"/g)).toHaveLength(4);
      expect(html).toContain(", filtre indisponible: les deux classes ont le même programme");
      expect(html).toContain(", filtre indisponible: aucun cours ce jour");
      // Mardi garde sa pastille Cyber pressée.
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    });
  });

  describe("dinos des têtes (#157)", () => {
    const date = "2026-12-09";
    const days = weekDays(date, courses);
    const heads = days.map(() => "trex" as const);
    const classes = days.map(() => ["stegosaurus", "triceratops"] as const);
    const page = renderToString(
      <WeekView
        days={days}
        courses={courses}
        now={new Date("2026-12-09T10:30:00+01:00")}
        onOpenCourse={() => {}}
        pxPerMinute={0.98}
        axis={{ start: 8, end: 24 }}
        headDinos={heads}
        classDinos={classes}
        todayMood="inquiet"
      />,
    );
    /** Dinos de la tête d'un jour: tout ce qui précède sa section. */
    const head = (name: string) => {
      const start = page.indexOf(`>${name}<`);
      return page.slice(page.lastIndexOf("<div", page.lastIndexOf("<div", start) - 1), start);
    };

    it("pose un dino devant le nom de chaque jour, décoratif, sans changer son texte", () => {
      for (const name of ["Lundi 7", "Mardi 8", "Mercredi 9", "Jeudi 10", "Vendredi 11"]) {
        expect(page).toContain(name);
      }
      expect(page.match(/data-emplacement="head:/g)).toHaveLength(days.length);
      expect(head("Mercredi 9")).toContain('data-emplacement="head:2026-12-09"');
      expect(page).toContain("size-[0.9em]");
      expect(page).not.toMatch(/aria-label="[^"]*dino/i);
    });

    it("donne au jour courant l'humeur du jour et un dino content aux autres", () => {
      expect(head("Mercredi 9")).toContain('data-humeur="inquiet"');
      expect(head("Mardi 8")).toContain('data-humeur="content"');
    });

    it("pose un dino dans chaque tête de classe, avec le sens du jour", () => {
      expect(page.match(/data-emplacement="class-cyber:/g)).toHaveLength(days.length);
      expect(page.match(/data-emplacement="class-dev:/g)).toHaveLength(days.length);
      expect(page).toContain('data-emplacement="class-dev:2026-12-09"');
    });
  });
});
