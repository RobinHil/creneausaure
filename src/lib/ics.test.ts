import { describe, expect, it } from "vitest";
import sample from "../../fixtures/ics/zeus-sample.ics?raw";
import { parseCourses } from "./ics.ts";

const calendar = (...events: string[]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//FR", ...events, "END:VCALENDAR", ""].join(
    "\r\n",
  );

const event = (lines: string[]) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");

// Fenêtre du 30 novembre au 20 décembre 2026 à Paris
const from = new Date("2026-11-29T23:00:00Z");
const until = new Date("2026-12-20T23:00:00Z");

describe("parseCourses", () => {
  it("lit un cours complet", () => {
    const ics = calendar(
      event([
        "UID:algo@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:Algorithmique",
        "LOCATION:Salle 204",
        'ORGANIZER;CN="Ada Lovelace":mailto:ada@test',
        "DESCRIPTION:Graphes\\, suite.\\nApporter son ordinateur.",
      ]),
    );
    expect(parseCourses(ics, "dev", from, until)).toEqual([
      {
        uid: "algo@test",
        classId: "dev",
        title: "Algorithmique",
        start: "2026-12-09T08:30:00+01:00",
        end: "2026-12-09T10:30:00+01:00",
        rooms: ["Salle 204"],
        teacher: "Ada Lovelace",
        activityType: "",
        graded: false,
        online: false,
        onlineUrl: "",
        description: "Graphes, suite.\nApporter son ordinateur.",
        isExam: false,
        allDay: false,
      },
    ]);
  });

  it("laisse la salle et l'enseignant vides quand ils manquent", () => {
    const ics = calendar(
      event([
        "UID:libre@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:Projet",
      ]),
    );
    const [course] = parseCourses(ics, "cyber", from, until);
    expect(course.rooms).toEqual([]);
    expect(course.teacher).toBe("");
    expect(course.description).toBe("");
  });

  it("trouve l'enseignant dans la description sans ORGANIZER", () => {
    const ics = calendar(
      event([
        "UID:tp@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:TP",
        "DESCRIPTION:Groupe B\\nIntervenant : Alan Turing\\n",
      ]),
    );
    expect(parseCourses(ics, "cyber", from, until)[0].teacher).toBe("Alan Turing");
  });

  it('laisse l\'enseignant vide quand la ligne "Intervenant :" ne porte aucun nom', () => {
    for (const description of [
      "Intervenant :\\nAlan Turing",
      "Intervenant :   \\nAlan Turing",
      "Intervenant\\n: Alan Turing",
      "Groupe B\\nIntervenant :\\nAlan Turing\\n",
    ]) {
      const ics = calendar(
        event([
          "UID:vide@test",
          "DTSTART:20261209T073000Z",
          "DTEND:20261209T093000Z",
          "SUMMARY:TP",
          `DESCRIPTION:${description}`,
        ]),
      );
      expect(parseCourses(ics, "cyber", from, until)[0].teacher, description).toBe("");
    }
  });

  it('passe une ligne "Intervenant :" sans nom pour lire la suivante', () => {
    const ics = calendar(
      event([
        "UID:suivante@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:TP",
        "DESCRIPTION:Intervenant :   \\nIntervenant : Alan Turing",
      ]),
    );
    expect(parseCourses(ics, "cyber", from, until)[0].teacher).toBe("Alan Turing");
  });

  it("lit la description en temps linéaire, même avec de longues suites de blancs", () => {
    const blanks = " ".repeat(200_000);
    const ics = calendar(
      event([
        "UID:blancs@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:TP",
        `DESCRIPTION:Groupe B${"\\n".repeat(50_000)}.${String.fromCharCode(0x2028).repeat(50_000)}.\\nIntervenant : Alan Turing${blanks}x\\nIntervenant :${blanks}`,
      ]),
    );
    const start = performance.now();
    const [course] = parseCourses(ics, "cyber", from, until);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(course.teacher).toBe(`Alan Turing${blanks}x`);
  });

  it("rogne les blancs qui suivent le nom de l'enseignant", () => {
    const ics = calendar(
      event([
        "UID:rogne@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:TP",
        "DESCRIPTION:Intervenant : Alan Turing   \\nSuite",
      ]),
    );
    expect(parseCourses(ics, "cyber", from, until)[0].teacher).toBe("Alan Turing");
  });

  it("lit le type d'activité dans la description, sinon dans l'intitulé, en mot entier", () => {
    const course = (uid: string, summary: string, description = "") =>
      event([
        `UID:${uid}`,
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
      ]);
    const ics = calendar(
      course("desc", "TP Réseaux", "TD Noté"),
      course("titre", "TD Algorithmique"),
      course("cm", "CM de droit"),
      course("fragment", "STD et TPE", "Note: salle changée"),
      course("note", "Réseaux", "NOTÉE"),
      course("aucun", "Réseaux"),
      course("titre-note", "Projet noté"),
      course("nfd", "Réseaux", "TP Note\u0301"),
    );
    const byUid = Object.fromEntries(
      parseCourses(ics, "dev", from, until).map((c) => [c.uid, [c.activityType, c.graded]]),
    );
    expect(byUid).toEqual({
      desc: ["TD", true],
      titre: ["TD", false],
      cm: ["CM", false],
      fragment: ["", false],
      note: ["", true],
      aucun: ["", false],
      "titre-note": ["", true],
      nfd: ["TP", true],
    });
  });

  it("marque le distanciel d'après URL et garde l'URL telle quelle", () => {
    const ics = calendar(
      event([
        "UID:visio@test",
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        "SUMMARY:Conférence",
        "URL:https://example.test/visio",
      ]),
    );
    expect(parseCourses(ics, "dev", from, until)[0]).toMatchObject({
      online: true,
      onlineUrl: "https://example.test/visio",
    });
  });

  it("marque les examens d'après le titre, sans tenir compte de la casse ni des accents", () => {
    const titled = (uid: string, summary: string) =>
      event([
        `UID:${uid}`,
        "DTSTART:20261209T073000Z",
        "DTEND:20261209T093000Z",
        `SUMMARY:${summary}`,
      ]);
    const ics = calendar(
      titled("partiel@test", "PARTIELS de rattrapage"),
      titled("soutenance@test", "Pré-Soutenance projet"),
      titled("preexamen@test", "Préexamen de rentrée"),
    );
    expect(parseCourses(ics, "dev", from, until).map((c) => [c.uid, c.isExam])).toEqual([
      ["partiel@test", true],
      ["soutenance@test", true],
      ["preexamen@test", false],
    ]);
  });

  it("donne la même heure de Paris pour un cours en UTC et un cours avec TZID", () => {
    const ics = calendar(
      event(["UID:utc@test", "DTSTART:20261209T073000Z", "DTEND:20261209T093000Z", "SUMMARY:A"]),
      event([
        "UID:tzid@test",
        "DTSTART;TZID=Europe/Paris:20261209T083000",
        "DTEND;TZID=Europe/Paris:20261209T103000",
        "SUMMARY:B",
      ]),
      event(["UID:flottant@test", "DTSTART:20261209T083000", "DTEND:20261209T103000", "SUMMARY:C"]),
    );
    const courses = parseCourses(ics, "dev", from, until);
    expect(courses.map((c) => [c.start, c.end])).toEqual([
      ["2026-12-09T08:30:00+01:00", "2026-12-09T10:30:00+01:00"],
      ["2026-12-09T08:30:00+01:00", "2026-12-09T10:30:00+01:00"],
      ["2026-12-09T08:30:00+01:00", "2026-12-09T10:30:00+01:00"],
    ]);
  });

  it("applique l'heure d'été et un TZID d'un autre fuseau", () => {
    const summer = {
      from: new Date("2026-06-28T22:00:00Z"),
      until: new Date("2026-07-19T22:00:00Z"),
    };
    const ics = calendar(
      event(["UID:ete@test", "DTSTART:20260701T063000Z", "DTEND:20260701T083000Z", "SUMMARY:A"]),
      event([
        "UID:ny@test",
        "DTSTART;TZID=America/New_York:20260701T080000",
        "DTEND;TZID=America/New_York:20260701T090000",
        "SUMMARY:B",
      ]),
    );
    expect(parseCourses(ics, "dev", summer.from, summer.until).map((c) => c.start)).toEqual([
      "2026-07-01T08:30:00+02:00",
      "2026-07-01T14:00:00+02:00",
    ]);
  });

  it("calcule la fin depuis DURATION", () => {
    const ics = calendar(
      event(["UID:duree@test", "DTSTART:20261209T073000Z", "DURATION:PT1H30M", "SUMMARY:A"]),
    );
    expect(parseCourses(ics, "dev", from, until)[0].end).toBe("2026-12-09T10:00:00+01:00");
  });

  describe("périodes d'une ou plusieurs journées", () => {
    const period = (uid: string, ...dates: string[]) =>
      event([`UID:${uid}`, ...dates, "SUMMARY:ENTREPRISE"]);
    const read = (ics: string, window = { from, until }) =>
      parseCourses(ics, "cyber", window.from, window.until).map((c) => [
        c.uid,
        c.start,
        c.end,
        c.allDay,
      ]);

    it("marque une journée seule, en date ou en heures de 00:00 à 23:30", () => {
      expect(
        read(
          calendar(
            period("date@test", "DTSTART;VALUE=DATE:20261208", "DTEND;VALUE=DATE:20261209"),
            period("sans-fin@test", "DTSTART;VALUE=DATE:20261210"),
            period("ferie@test", "DTSTART:20261214T230000Z", "DTEND:20261215T223000Z"),
          ),
        ),
      ).toEqual([
        ["date@test", "2026-12-08T00:00:00+01:00", "2026-12-09T00:00:00+01:00", true],
        ["sans-fin@test", "2026-12-10T00:00:00+01:00", "2026-12-11T00:00:00+01:00", true],
        ["ferie@test", "2026-12-15T00:00:00+01:00", "2026-12-15T23:30:00+01:00", true],
      ]);
    });

    it("marque une période de plusieurs jours et une semaine entière", () => {
      expect(
        read(
          calendar(
            period("jours@test", "DTSTART;VALUE=DATE:20261201", "DTEND;VALUE=DATE:20261204"),
            period("semaine@test", "DTSTART:20261206T231500Z", "DTEND:20261212T230000Z"),
          ),
        ),
      ).toEqual([
        ["jours@test", "2026-12-01T00:00:00+01:00", "2026-12-04T00:00:00+01:00", true],
        ["semaine@test", "2026-12-07T00:15:00+01:00", "2026-12-13T00:00:00+01:00", true],
      ]);
    });

    it("garde minuit à Paris au passage à l'heure d'hiver", () => {
      const autumn = {
        from: new Date("2026-10-18T22:00:00Z"),
        until: new Date("2026-11-08T23:00:00Z"),
      };
      expect(
        read(
          calendar(
            period("date@test", "DTSTART;VALUE=DATE:20261024", "DTEND;VALUE=DATE:20261027"),
            period("heures@test", "DTSTART:20261023T220000Z", "DTEND:20261026T224500Z"),
          ),
          autumn,
        ),
      ).toEqual([
        ["date@test", "2026-10-24T00:00:00+02:00", "2026-10-27T00:00:00+01:00", true],
        ["heures@test", "2026-10-24T00:00:00+02:00", "2026-10-26T23:45:00+01:00", true],
      ]);
    });

    it("laisse un long cours en heures sur l'axe", () => {
      expect(
        read(calendar(period("long@test", "DTSTART:20261209T070000Z", "DTEND:20261209T190000Z"))),
      ).toEqual([["long@test", "2026-12-09T08:00:00+01:00", "2026-12-09T20:00:00+01:00", false]]);
    });
  });

  it("retire les doublons d'UID et filtre hors fenêtre", () => {
    const ics = calendar(
      event(["UID:a@test", "DTSTART:20261209T073000Z", "DTEND:20261209T093000Z", "SUMMARY:A"]),
      event(["UID:a@test", "DTSTART:20261209T073000Z", "DTEND:20261209T093000Z", "SUMMARY:A"]),
      // finit à minuit pile au début de la fenêtre
      event(["UID:avant@test", "DTSTART:20261129T220000Z", "DTEND:20261129T230000Z", "SUMMARY:X"]),
      // commence à minuit pile après la fin de la fenêtre
      event(["UID:apres@test", "DTSTART:20261220T230000Z", "DTEND:20261221T010000Z", "SUMMARY:Y"]),
      // premier et dernier cours possibles
      event(["UID:debut@test", "DTSTART:20261129T230000Z", "DTEND:20261130T010000Z", "SUMMARY:B"]),
      event(["UID:fin@test", "DTSTART:20261220T210000Z", "DTEND:20261220T225900Z", "SUMMARY:C"]),
    );
    expect(parseCourses(ics, "cyber", from, until).map((c) => c.uid)).toEqual([
      "a@test",
      "debut@test",
      "fin@test",
    ]);
  });

  it("accepte un calendrier sans cours et refuse ce qui n'est pas un VCALENDAR", () => {
    expect(parseCourses(calendar(), "dev", from, until)).toEqual([]);
    for (const ics of [
      "",
      "<!DOCTYPE html>\n<html><body>Erreur</body></html>\n",
      calendar().replace("END:VCALENDAR\r\n", ""),
      event(["UID:seul@test", "DTSTART:20261209T073000Z", "SUMMARY:A"]),
      calendar() + calendar(),
    ]) {
      expect(() => parseCourses(ics, "dev", from, until)).toThrow();
    }
  });
});

// Échantillon anonymisé d'un vrai flux Zeus (docs/ZEUS-ICS.md, Forme des flux)
describe("parseCourses sur l'échantillon Zeus", () => {
  const courses = parseCourses(sample, "cyber", from, until);
  const byUid = (suffix: string) => courses.find((c) => c.uid.endsWith(suffix));

  it("garde les événements qui chevauchent la fenêtre, période en entreprise comprise", () => {
    expect(courses.map((c) => [c.title, c.start, c.end])).toEqual([
      ["ENTREPRISE", "2026-11-23T00:00:00+01:00", "2026-12-06T22:45:00+01:00"],
      ["Systèmes d'exploitation", "2026-12-07T09:00:00+01:00", "2026-12-07T13:00:00+01:00"],
      ["Présentation du parcours fictif", "2026-12-08T18:00:00+01:00", "2026-12-08T19:00:00+01:00"],
      ["Programmation réseau", "2026-12-10T14:00:00+01:00", "2026-12-10T17:00:00+01:00"],
      ["Réunion & Échanges", "2026-12-10T17:00:00+01:00", "2026-12-10T17:30:00+01:00"],
      ["Architecture des ordinateurs", "2026-12-15T14:00:00+01:00", "2026-12-15T17:00:00+01:00"],
      ["EXAMEN", "2026-12-18T11:00:00+01:00", "2026-12-18T18:00:00+01:00"],
    ]);
  });

  it("marque la période en entreprise, et elle seule, comme journée entière", () => {
    expect(courses.filter((c) => c.allDay).map((c) => c.uid)).toEqual([byUid("001")?.uid]);
  });

  it("reconnaît chaque forme de période de l'année, et aucun cours", () => {
    const year = parseCourses(
      sample,
      "cyber",
      new Date("2026-08-31T22:00:00Z"),
      new Date("2027-08-31T22:00:00Z"),
    );
    expect(year.filter((c) => c.allDay).map((c) => c.title)).toEqual([
      "ENTREPRISE",
      "ENTREPRISE",
      "Révisions",
      "Férié",
      "International",
      "ENTREPRISE",
    ]);
  });

  it("lit la salle dans LOCATION, plusieurs salles séparées par des virgules", () => {
    expect(byUid("002")?.rooms).toEqual(["SA101 (salle 1)"]);
    expect(byUid("006")?.rooms).toEqual(["SA103 (salle 3)", "SA104 (salle 4)"]);
    expect(byUid("007")?.rooms).toEqual([
      "SA105 (salle 5)",
      "SA106 (salle 6)",
      "SB AB - SB301",
      "SB 12 - SB302",
      "Site Fictif - 1er Amphithéâtre 2",
    ]);
    expect(byUid("001")?.rooms).toEqual([]);
    expect(byUid("003")?.rooms).toEqual([]);
  });

  it("laisse l'enseignant vide: Zeus ne le fournit pas", () => {
    expect(courses.every((c) => c.teacher === "")).toBe(true);
  });

  it("lit le lien Teams du distanciel dans URL, et rien ailleurs", () => {
    expect(byUid("003")).toMatchObject({
      online: true,
      onlineUrl: "https://teams.microsoft.com/meet/0000000000000?p=AnonymeXYZ",
      rooms: [],
    });
    const others = courses.filter((c) => c.uid !== byUid("003")?.uid);
    expect(others.every((c) => !c.online && c.onlineUrl === "")).toBe(true);
  });

  it("lit le type d'activité et la notation dans une description d'une ligne", () => {
    expect(byUid("004")).toMatchObject({ activityType: "TP", graded: true });
    expect(byUid("005")).toMatchObject({ activityType: "", graded: false });
    expect(byUid("002")).toMatchObject({ activityType: "", graded: false });
  });

  it("garde la description d'une ligne et marque l'examen", () => {
    expect(byUid("004")?.description).toBe("TP Noté");
    expect(byUid("002")?.description).toBe("");
    // EXAMEN en intitulé et TP noté; un cours rattrapé pour un autre groupe n'est pas une épreuve.
    expect(courses.filter((c) => c.isExam).map((c) => c.uid)).toEqual([
      byUid("004")?.uid,
      byUid("007")?.uid,
    ]);
    expect(byUid("006")?.isExam).toBe(false);
  });
});
