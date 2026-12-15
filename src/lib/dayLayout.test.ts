import { describe, expect, it } from "vitest";
import {
  type Axis,
  BASE_AXIS,
  CARD_GAP,
  MIN_CARD_HEIGHT,
  axisFor,
  axisHeight,
  axisScale,
  axisSpan,
  formatAxisHour,
  cardFade,
  courseStatus,
  coursesOn,
  coversDate,
  dinoCoversHour,
  eventsOn,
  fadeStyle,
  layoutColumn,
  nowLineTop,
  periodsOn,
  revealBox,
} from "./dayLayout.ts";
import type { Course } from "./snapshot.ts";

const course = (classId: Course["classId"], start: string, end: string): Course => ({
  uid: `${classId}-${start}`,
  classId,
  title: "Cours",
  start,
  end,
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

/** Axe étendu de 8:00 à minuit, à 0.86 px par minute (826 px), pour les calculs ci-dessous. */
const FULL: Axis = { start: 8, end: 24 };
const P = 0.86;

/** Boîte d'un cours seul dans sa colonne; null hors axe. */
const cardBox = (c: Course) => layoutColumn([c], P, FULL)[0]?.box ?? null;

describe("axisScale", () => {
  it("étale les minutes de l'axe sur la hauteur mesurée", () => {
    expect(axisScale(960, FULL)).toBe(1);
    expect(axisScale(720, BASE_AXIS)).toBe(1);
    expect(axisHeight(axisScale(713, FULL), FULL)).toBe(713);
  });
});

describe("axisFor", () => {
  const day = "2026-12-09";
  it("couvre 8:00-20:00 au moins, même sans cours", () => {
    expect(axisFor([], [day])).toEqual({ start: 8, end: 20 });
    expect(
      axisFor([course("dev", "2026-12-09T09:00:00+01:00", "2026-12-09T12:00:00+01:00")], [day]),
    ).toEqual({ start: 8, end: 20 });
  });

  it("s'étend à l'heure pleine du premier début et de la dernière fin, minuit au plus", () => {
    const courses = [
      course("cyber", "2026-12-09T07:30:00+01:00", "2026-12-09T09:00:00+01:00"),
      course("dev", "2026-12-09T20:00:00+01:00", "2026-12-09T21:15:00+01:00"),
    ];
    expect(axisFor(courses, [day])).toEqual({ start: 7, end: 22 });
    const night = course("dev", "2026-12-09T21:00:00+01:00", "2026-12-10T01:00:00+01:00");
    expect(axisFor([night], [day])).toEqual({ start: 8, end: 24 });
  });

  it("ne lit que les cours horaires des jours affichés", () => {
    const other = course("dev", "2026-12-10T06:00:00+01:00", "2026-12-10T07:00:00+01:00");
    const period = {
      ...course("dev", "2026-12-09T00:00:00+01:00", "2026-12-10T00:00:00+01:00"),
      allDay: true,
    };
    expect(axisFor([other, period], [day])).toEqual({ start: 8, end: 20 });
    expect(axisFor([other], [day, "2026-12-10"])).toEqual({ start: 6, end: 20 });
  });

  it("écrit minuit 00:00, jamais 24:00", () => {
    expect(formatAxisHour(8)).toBe("8:00");
    expect(formatAxisHour(24)).toBe("00:00");
  });
});

describe("cardBox", () => {
  it("place un cours à 0.86 px par minute depuis 8:00", () => {
    // 8:00 à 24:00: 960 min.
    expect(axisHeight(P, FULL)).toBe(826);
    expect(
      cardBox(course("cyber", "2026-12-09T08:00:00+01:00", "2026-12-09T10:00:00+01:00")),
    ).toEqual({ top: 0, height: 95 });
    expect(
      cardBox(course("cyber", "2026-12-09T10:15:00+01:00", "2026-12-09T12:15:00+01:00")),
    ).toEqual({ top: 116, height: 95 });
    expect(
      cardBox(course("dev", "2026-12-09T10:45:00+01:00", "2026-12-09T12:00:00+01:00")),
    ).toEqual({ top: 142, height: 56 });
  });

  it("lit les horaires à l'heure de Paris, en été comme en hiver", () => {
    expect(cardBox(course("dev", "2026-07-01T07:00:00Z", "2026-07-01T08:30:00Z"))).toEqual({
      top: 52,
      height: 69,
    });
  });

  it("place les cours du soir jusqu'à minuit", () => {
    expect(
      cardBox(course("dev", "2026-12-09T20:00:00+01:00", "2026-12-09T21:00:00+01:00")),
    ).toEqual({ top: 619, height: 44 });
    expect(
      cardBox(course("dev", "2026-12-09T22:30:00+01:00", "2026-12-10T00:00:00+01:00")),
    ).toEqual({ top: 748, height: 70 });
  });

  it("rogne aux bornes de l'axe et écarte un cours hors axe", () => {
    expect(
      cardBox(course("dev", "2026-12-09T22:00:00+01:00", "2026-12-10T00:30:00+01:00")),
    ).toEqual({ top: 722, height: 96 });
    expect(
      cardBox(course("dev", "2026-12-09T07:00:00+01:00", "2026-12-09T09:00:00+01:00")),
    ).toEqual({ top: 0, height: 44 });
    expect(
      cardBox(course("dev", "2026-12-09T06:00:00+01:00", "2026-12-09T08:00:00+01:00")),
    ).toBeNull();
    // Commencé après minuit: avant 8:00 ce jour-là.
    expect(
      cardBox(course("dev", "2026-12-09T00:30:00+01:00", "2026-12-09T02:00:00+01:00")),
    ).toBeNull();
  });
});

describe("estompage", () => {
  const span = (start: string, end: string) =>
    axisSpan(course("dev", `2026-12-09T${start}:00+01:00`, end), FULL)!;

  it("note un cours rogné à minuit", () => {
    expect(span("22:00", "2026-12-10T00:30:00+01:00")).toMatchObject({ cutEnd: true });
    expect(span("22:00", "2026-12-10T00:00:00+01:00")).toMatchObject({ cutEnd: false });
    expect(span("08:00", "2026-12-09T10:00:00+01:00")).toMatchObject({ cutEnd: false });
  });

  it("estompe le bas d'un cours rogné sur 24 px, moins sur une carte courte", () => {
    const evening = span("22:00", "2026-12-10T00:30:00+01:00");
    expect(cardFade(evening, 100)).toEqual({ top: 0, bottom: 24 });
    expect(cardFade(evening, 36)).toEqual({ top: 0, bottom: 12 });
    expect(cardFade(span("09:00", "2026-12-09T10:00:00+01:00"), 49)).toEqual({
      top: 0,
      bottom: 0,
    });
  });

  it("place l'estompage dans la boîte de la carte", () => {
    const placed = layoutColumn(
      [course("dev", "2026-12-09T22:00:00+01:00", "2026-12-10T01:00:00+01:00")],
      P,
      FULL,
    );
    expect(placed[0].fade).toEqual({ top: 0, bottom: 24 });
  });

  it("masque en dégradé vers chaque côté estompé, jusqu'à la borne de l'axe", () => {
    expect(fadeStyle({ top: 0, bottom: 0 })).toBeUndefined();
    expect(fadeStyle({ top: 0, bottom: 24 })).toEqual({
      maskImage: "linear-gradient(#000 0, #000 calc(100% - 24px), transparent 100%)",
      maskSize: "100% calc(100% + 8px)",
      maskRepeat: "repeat-x",
      maskClip: "no-clip",
    });
    // Une bande libre, qui va elle-même jusqu'à la borne, n'étend pas son masque (D067).
    expect(fadeStyle({ top: 0, bottom: 12 }, 0)?.maskSize).toBe("100% 100%");
    expect(fadeStyle({ top: 16, bottom: 24 })?.maskImage).toBe(
      "linear-gradient(transparent 0, #000 16px, #000 calc(100% - 24px), transparent 100%)",
    );
  });
});

describe("revealBox", () => {
  // 0.86 px par minute: 30 min font 26 px, 3 h 155 px.
  it("montre l'heure actuelle avec 30 minutes avant et 3 heures après", () => {
    expect(revealBox(600, 100, P, FULL)).toEqual({ top: 574, height: 181 });
  });

  it("montre le premier cours quand l'heure actuelle n'est pas sur l'axe", () => {
    expect(revealBox(null, 619, P, FULL)).toEqual({ top: 593, height: 181 });
  });

  it("reste dans l'axe et ne vise rien sans repère", () => {
    expect(revealBox(-1, 0, P, FULL)).toEqual({ top: 0, height: 154 });
    expect(revealBox(800, null, P, FULL)).toEqual({ top: 774, height: 52 });
    expect(revealBox(null, null, P, FULL)).toBeNull();
  });
});

describe("layoutColumn", () => {
  const at = (from: string, to: string) =>
    course("cyber", `2026-12-09T${from}:00+01:00`, `2026-12-09T${to}:00+01:00`);
  const lanes = (courses: Course[]) =>
    layoutColumn(courses, P, FULL).map((p) => [
      p.course.start.slice(11, 16),
      p.lane.index,
      p.lane.count,
    ]);

  it("donne toute la largeur à un cours seul et à des cours bout à bout", () => {
    expect(lanes([at("08:00", "10:00"), at("10:00", "12:00")])).toEqual([
      ["08:00", 0, 1],
      ["10:00", 0, 1],
    ]);
  });

  it("met côte à côte deux cours qui se chevauchent, totalement ou en partie", () => {
    const full = layoutColumn(
      [at("10:00", "12:00"), { ...at("10:00", "12:00"), uid: "b" }],
      P,
      FULL,
    );
    expect(full.map((p) => p.lane)).toEqual([
      { index: 0, count: 2 },
      { index: 1, count: 2 },
    ]);
    expect(full[0].box).toEqual(full[1].box);
    expect(lanes([at("10:30", "12:00"), at("10:00", "12:00")])).toEqual([
      ["10:00", 0, 2],
      ["10:30", 1, 2],
    ]);
  });

  it("répartit trois cours parallèles sur trois voies", () => {
    expect(lanes([at("09:00", "12:00"), at("09:30", "11:00"), at("10:00", "10:30")])).toEqual([
      ["09:00", 0, 3],
      ["09:30", 1, 3],
      ["10:00", 2, 3],
    ]);
  });

  it("réutilise la voie libérée dans une chaîne A-B-C où A et C ne se chevauchent pas", () => {
    expect(lanes([at("08:00", "10:00"), at("09:00", "11:00"), at("10:00", "12:00")])).toEqual([
      ["08:00", 0, 2],
      ["09:00", 1, 2],
      ["10:00", 0, 2],
    ]);
  });

  it("isole les groupes: un cours après la chaîne reprend toute la largeur", () => {
    expect(
      lanes([
        at("08:00", "10:00"),
        at("09:00", "11:00"),
        at("11:00", "12:00"),
        at("13:00", "14:00"),
      ]),
    ).toEqual([
      ["08:00", 0, 2],
      ["09:00", 1, 2],
      ["11:00", 0, 1],
      ["13:00", 0, 1],
    ]);
  });

  it("écarte les cours hors axe et place les autres à l'échelle demandée", () => {
    const placed = layoutColumn([at("06:00", "07:00"), at("08:00", "10:00")], 0.98, FULL);
    expect(placed.map((p) => p.box)).toEqual([{ top: 0, height: 110 }]);
  });

  it("garde à une carte la hauteur d'une ligne de titre quand l'axe entier tient sur un petit écran", () => {
    // 30 minutes à 0.4 px par minute: 9 px, relevés à 26.
    const [short] = layoutColumn([at("16:30", "17:00")], 0.4, BASE_AXIS);
    expect(short.box).toEqual({ top: 204, height: MIN_CARD_HEIGHT });
    const [long] = layoutColumn([at("16:00", "18:00")], 0.4, BASE_AXIS);
    expect(long.box).toEqual({ top: 192, height: 40 });
    // En bas de l'axe (288 px), la carte relevée remonte pour finir 8 px au-dessus de 20:00.
    const [last] = layoutColumn([at("19:30", "20:00")], 0.4, BASE_AXIS);
    expect(last.box).toEqual({ top: 254, height: MIN_CARD_HEIGHT });
  });

  it("met à côté de la suivante une carte relevée qui la couvrirait (#115)", () => {
    // 0.5 px par minute: 30 minutes font 12 px, relevés à 26, qui atteindraient 14:00 (15 px plus bas).
    const placed = layoutColumn([at("13:30", "14:00"), at("14:00", "15:00")], 0.5, BASE_AXIS);
    expect(placed.map((p) => p.lane)).toEqual([
      { index: 0, count: 2 },
      { index: 1, count: 2 },
    ]);
    // Assez d'échelle pour 26 px et l'espace de 8 px: ils restent l'un sous l'autre.
    expect(
      layoutColumn([at("13:30", "14:00"), at("14:00", "15:00")], 1.2, BASE_AXIS).map((p) => p.lane),
    ).toEqual([
      { index: 0, count: 1 },
      { index: 0, count: 1 },
    ]);
  });

  it("garde exactement 8 px entre deux cours bout à bout, quel que soit l'arrondi (#116)", () => {
    for (const scale of [0.8, 0.86, 0.93, 1.035, 1.08, 1.37]) {
      const [a, b] = layoutColumn([at("10:10", "11:35"), at("11:35", "13:00")], scale, BASE_AXIS);
      expect(b.box.top - (a.box.top + a.box.height), String(scale)).toBe(CARD_GAP);
      expect(b.lane.count).toBe(1);
    }
  });

  it("met à côté de la précédente une carte remontée en bas de l'axe", () => {
    const placed = layoutColumn([at("18:30", "19:30"), at("19:30", "20:00")], 0.4, BASE_AXIS);
    expect(placed.map((p) => p.lane.count)).toEqual([2, 2]);
  });

  it("laisse toujours l'espace entre deux cours entre deux cartes d'une voie, à toute échelle", () => {
    // Générateur fixe: 2 à 6 cours de 30 minutes à 2 heures, au quart d'heure, de 8:00 à 19:00.
    let seed = 115;
    const next = (n: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 1;
      return seed % n;
    };
    const time = (minutes: number) =>
      `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    for (let run = 0; run < 2000; run++) {
      const courses = Array.from({ length: 2 + next(5) }, (_, i) => {
        const from = 480 + next(45) * 15;
        const c = at(time(from), time(from + [30, 45, 60, 90, 120][next(5)]));
        return { ...c, uid: `c${i}` };
      });
      const scale = 0.3 + next(80) / 100;
      const placed = layoutColumn(courses, scale, BASE_AXIS);
      // Deux cartes dont les voies se recouvrent, du même groupe ou non, gardent 8 px entre elles.
      const left = ({ lane }: (typeof placed)[number]) => lane.index / lane.count;
      const right = ({ lane }: (typeof placed)[number]) => (lane.index + 1) / lane.count;
      for (const a of placed) {
        for (const b of placed) {
          if (a === b || right(a) <= left(b) || right(b) <= left(a)) continue;
          const apart =
            a.box.top + a.box.height + CARD_GAP <= b.box.top ||
            b.box.top + b.box.height + CARD_GAP <= a.box.top;
          expect(apart, `${scale} ${courses.map((c) => c.start).join(" ")}`).toBe(true);
        }
      }
    }
  });

  it("place les cours depuis le début d'un axe avancé à 7:00", () => {
    const [early] = layoutColumn([at("07:30", "09:00")], 1, { start: 7, end: 20 });
    expect(early.box).toEqual({ top: 30, height: 82 });
    expect(early.fade).toEqual({ top: 0, bottom: 0 });
  });
});

describe("coursesOn", () => {
  it("garde les cours de la classe qui commencent ce jour à Paris", () => {
    const courses = [
      course("cyber", "2026-12-09T08:00:00+01:00", "2026-12-09T10:00:00+01:00"),
      course("dev", "2026-12-09T08:00:00+01:00", "2026-12-09T10:00:00+01:00"),
      course("cyber", "2026-12-08T23:30:00Z", "2026-12-09T01:00:00Z"),
      course("cyber", "2026-12-10T08:00:00+01:00", "2026-12-10T10:00:00+01:00"),
    ];
    expect(coursesOn(courses, "2026-12-09", "cyber").map((c) => c.start)).toEqual([
      "2026-12-09T08:00:00+01:00",
      "2026-12-08T23:30:00Z",
    ]);
  });
});

describe("périodes", () => {
  const period = (classId: Course["classId"], start: string, end: string): Course => ({
    ...course(classId, start, end),
    title: "ENTREPRISE",
    allDay: true,
  });
  // Du lundi 30 novembre 00:00 au vendredi 4 décembre 22:45, comme Zeus
  const week = period("cyber", "2026-11-30T00:00:00+01:00", "2026-12-04T22:45:00+01:00");
  const lesson = course("cyber", "2026-11-30T13:30:00+01:00", "2026-11-30T15:00:00+01:00");

  it("couvre chaque jour de son début à sa dernière minute, pas le lendemain d'une fin à minuit", () => {
    const days = ["2026-11-29", "2026-11-30", "2026-12-02", "2026-12-04", "2026-12-05"];
    expect(days.map((d) => coversDate(week, d))).toEqual([false, true, true, true, false]);
    const date = period("dev", "2026-12-08T00:00:00+01:00", "2026-12-09T00:00:00+01:00");
    expect(["2026-12-08", "2026-12-09"].map((d) => coversDate(date, d))).toEqual([true, false]);
  });

  it("range une période sur chaque jour couvert, hors des cours de l'axe", () => {
    const courses = [week, lesson];
    expect(periodsOn(courses, "2026-12-03", "cyber")).toEqual([week]);
    expect(periodsOn(courses, "2026-12-03", "dev")).toEqual([]);
    expect(coursesOn(courses, "2026-11-30", "cyber")).toEqual([lesson]);
    expect(eventsOn(courses, "2026-11-30", "cyber")).toEqual([week, lesson]);
  });

  it("garde une période commencée avant la fenêtre sur les jours qu'elle couvre", () => {
    // Zeus: du lundi 23 novembre 00:00 au dimanche 6 décembre 22:45
    const long = period("cyber", "2026-11-23T00:00:00+01:00", "2026-12-06T22:45:00+01:00");
    expect(periodsOn([long], "2026-12-01", "cyber")).toEqual([long]);
  });
});

describe("nowLineTop", () => {
  const at = (iso: string) => new Date(iso);

  it("centre la ligne de 2 px sur l'heure de Paris, aujourd'hui seulement", () => {
    // 10:30: 150 min, 129 px
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-09", P, FULL)).toBe(128);
    expect(nowLineTop(at("2026-07-01T08:30:00Z"), "2026-07-01", P, FULL)).toBe(128);
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-10", P, FULL)).toBeNull();
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-08", P, FULL)).toBeNull();
  });

  it("ne dessine rien avant 8:00, et suit la soirée jusqu'à minuit", () => {
    expect(nowLineTop(at("2026-12-09T07:59:00+01:00"), "2026-12-09", P, FULL)).toBeNull();
    expect(nowLineTop(at("2026-12-09T08:00:00+01:00"), "2026-12-09", P, FULL)).toBe(-1);
    expect(nowLineTop(at("2026-12-09T20:00:00+01:00"), "2026-12-09", P, FULL)).toBe(618);
    expect(nowLineTop(at("2026-12-09T23:59:00+01:00"), "2026-12-09", P, FULL)).toBe(
      axisHeight(P, FULL) - 2,
    );
    expect(nowLineTop(at("2026-12-10T00:00:00+01:00"), "2026-12-09", P, FULL)).toBeNull();
  });
});

describe("courseStatus", () => {
  const c = course("cyber", "2026-12-09T10:15:00+01:00", "2026-12-09T12:15:00+01:00");
  const at = (iso: string) => new Date(iso);

  it("est en cours de son début inclus à sa fin exclue", () => {
    expect(courseStatus(c, at("2026-12-09T10:14:00+01:00"))).toBe("upcoming");
    expect(courseStatus(c, at("2026-12-09T10:15:00+01:00"))).toBe("current");
    expect(courseStatus(c, at("2026-12-09T12:14:00+01:00"))).toBe("current");
    expect(courseStatus(c, at("2026-12-09T12:15:00+01:00"))).toBe("past");
  });

  it("classe passés les cours des jours précédents", () => {
    expect(courseStatus(c, at("2026-12-10T08:00:00+01:00"))).toBe("past");
    expect(courseStatus(c, at("2026-12-08T18:00:00+01:00"))).toBe("upcoming");
  });
});

// Vue jour à 0.86 px par minute: 10:00 est à 103 px.
const tenOClock = 103;
const axisPx = (minutesAfterEight: number) => Math.round(minutesAfterEight * 0.86);

describe("dinoCoversHour", () => {
  it("masque l'heure que le dino du marqueur chevauche", () => {
    expect(dinoCoversHour(axisPx(120), tenOClock)).toBe(true);
    expect(dinoCoversHour(axisPx(100), tenOClock)).toBe(true);
    expect(dinoCoversHour(axisPx(138), tenOClock)).toBe(true);
    // Bord exact: le bas du dino touche le haut de la boîte de l'heure.
    expect(dinoCoversHour(tenOClock - 18, tenOClock)).toBe(true);
  });

  it("garde les heures assez loin du dino", () => {
    expect(dinoCoversHour(tenOClock - 20, tenOClock)).toBe(false);
    expect(dinoCoversHour(tenOClock + 19, tenOClock)).toBe(false);
    expect(dinoCoversHour(axisPx(150), tenOClock)).toBe(false);
  });
});
