import { describe, expect, it } from "vitest";
import {
  AXIS_HEIGHT,
  cardBox,
  courseStatus,
  coursesOn,
  coversDate,
  dinoCoversHour,
  eventsOn,
  nowLineTop,
  periodsOn,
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

describe("cardBox", () => {
  it("place un cours à 0.86 px par minute depuis 8:00", () => {
    expect(AXIS_HEIGHT).toBe(619);
    expect(
      cardBox(course("cyber", "2026-12-09T08:00:00+01:00", "2026-12-09T10:00:00+01:00")),
    ).toEqual({ top: 0, height: 100 });
    expect(
      cardBox(course("cyber", "2026-12-09T10:15:00+01:00", "2026-12-09T12:15:00+01:00")),
    ).toEqual({ top: 116, height: 100 });
    expect(
      cardBox(course("dev", "2026-12-09T10:45:00+01:00", "2026-12-09T12:00:00+01:00")),
    ).toEqual({ top: 142, height: 62 });
  });

  it("lit les horaires à l'heure de Paris, en été comme en hiver", () => {
    expect(cardBox(course("dev", "2026-07-01T07:00:00Z", "2026-07-01T08:30:00Z"))).toEqual({
      top: 52,
      height: 74,
    });
  });

  it("rogne aux bornes de l'axe et écarte un cours hors axe", () => {
    expect(
      cardBox(course("dev", "2026-12-09T18:00:00+01:00", "2026-12-10T00:30:00+01:00")),
    ).toEqual({ top: 516, height: 100 });
    expect(
      cardBox(course("dev", "2026-12-09T07:00:00+01:00", "2026-12-09T09:00:00+01:00")),
    ).toEqual({ top: 0, height: 49 });
    expect(
      cardBox(course("dev", "2026-12-09T19:00:00+01:00", "2026-12-09T21:00:00+01:00")),
    ).toEqual({ top: 568, height: 49 });
    expect(
      cardBox(course("dev", "2026-12-09T20:00:00+01:00", "2026-12-09T21:00:00+01:00")),
    ).toBeNull();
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
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-09")).toBe(128);
    expect(nowLineTop(at("2026-07-01T08:30:00Z"), "2026-07-01")).toBe(128);
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-10")).toBeNull();
    expect(nowLineTop(at("2026-12-09T10:30:00+01:00"), "2026-12-08")).toBeNull();
  });

  it("ne dessine rien avant 8:00 ni après 20:00", () => {
    expect(nowLineTop(at("2026-12-09T07:59:00+01:00"), "2026-12-09")).toBeNull();
    expect(nowLineTop(at("2026-12-09T08:00:00+01:00"), "2026-12-09")).toBe(-1);
    expect(nowLineTop(at("2026-12-09T20:00:00+01:00"), "2026-12-09")).toBe(AXIS_HEIGHT - 1);
    expect(nowLineTop(at("2026-12-09T20:01:00+01:00"), "2026-12-09")).toBeNull();
    expect(nowLineTop(at("2026-12-09T23:30:00+01:00"), "2026-12-09")).toBeNull();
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
