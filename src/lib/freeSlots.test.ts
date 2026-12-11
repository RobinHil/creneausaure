import { describe, expect, it } from "vitest";
import { bandFade, formatAxisMinutes, freeSlots, hasPill, pillHasDino } from "./freeSlots.ts";
import type { Course } from "./snapshot.ts";

const DATE = "2026-12-09";

const course = (classId: Course["classId"], start: string, end: string, date = DATE): Course => ({
  uid: `${classId}-${date}-${start}`,
  classId,
  title: "Cours",
  start: `${date}T${start}:00+01:00`,
  end: `${end < start ? "2026-12-10" : date}T${end}:00+01:00`,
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

/** Créneaux en heures lisibles pour comparer simplement. */
const labels = (courses: Course[]) =>
  freeSlots(courses, DATE).map((s) => `${formatAxisMinutes(s.from)}-${formatAxisMinutes(s.to)}`);

describe("freeSlots", () => {
  it("ne laisse aucun créneau quand une classe est en période ce jour-là", () => {
    const entreprise: Course = {
      ...course("cyber", "00:00", "22:45", "2026-12-07"),
      title: "ENTREPRISE",
      end: "2026-12-11T22:45:00+01:00",
      allDay: true,
    };
    expect(labels([entreprise, course("dev", "09:00", "10:30")])).toEqual([]);
    expect(labels([entreprise])).toEqual([]);
    // Le lendemain de la fin, les créneaux reviennent
    const after = [entreprise, course("dev", "09:00", "10:30", "2026-12-12")];
    expect(freeSlots(after, "2026-12-12")).toHaveLength(2);
  });

  it("garde les intervalles où aucune des deux classes n'a cours", () => {
    expect(
      labels([
        course("cyber", "08:00", "10:00"),
        course("dev", "09:00", "10:30"),
        course("cyber", "10:15", "12:15"),
        course("dev", "10:45", "12:00"),
        course("dev", "13:30", "15:30"),
        course("cyber", "14:00", "16:00"),
        course("dev", "16:00", "17:30"),
      ]),
    ).toEqual(["12:15-13:30", "17:30-24:00"]);
  });

  it("fusionne les cours qui se chevauchent ou se suivent sans pause", () => {
    expect(
      labels([
        course("cyber", "09:00", "12:00"),
        course("dev", "10:00", "11:00"),
        course("dev", "12:00", "14:00"),
        course("cyber", "14:00", "16:00"),
      ]),
    ).toEqual(["08:00-09:00", "16:00-24:00"]);
  });

  it("couvre la plage de 08:00 à 24:00, cours du soir compris", () => {
    expect(labels([course("cyber", "08:00", "18:00"), course("dev", "20:00", "22:30")])).toEqual([
      "18:00-20:00",
      "22:30-24:00",
    ]);
    expect(labels([course("dev", "08:00", "23:30")])).toEqual(["23:30-24:00"]);
    expect(labels([course("dev", "08:00", "23:31")])).toEqual([]);
  });

  it("rogne les cours qui débordent de l'axe", () => {
    expect(labels([course("cyber", "07:00", "09:00"), course("dev", "18:00", "00:30")])).toEqual([
      "09:00-18:00",
    ]);
    expect(labels([course("dev", "06:00", "07:30"), course("cyber", "20:00", "21:00")])).toEqual([
      "08:00-20:00",
      "21:00-24:00",
    ]);
  });

  it("ignore un intervalle de 29 minutes et garde celui de 30 minutes", () => {
    expect(
      labels([
        course("cyber", "08:00", "10:00"),
        course("dev", "10:29", "12:00"),
        course("cyber", "12:30", "19:30"),
      ]),
    ).toEqual(["12:00-12:30", "19:30-24:00"]);
    expect(labels([course("cyber", "08:00", "23:31")])).toEqual([]);
  });

  it("ne produit aucune bande un jour sans cours", () => {
    expect(freeSlots([], DATE)).toEqual([]);
    expect(freeSlots([course("cyber", "08:00", "10:00", "2026-12-10")], DATE)).toEqual([]);
  });

  it("lit les horaires à l'heure de Paris en été", () => {
    const summer: Course = {
      ...course("dev", "08:00", "10:00"),
      start: "2026-07-01T06:00:00Z",
      end: "2026-07-01T17:00:00Z",
    };
    expect(freeSlots([summer], "2026-07-01")).toEqual([{ from: 660, to: 960 }]);
  });
});

describe("formatAxisMinutes", () => {
  it("affiche l'heure sur 24 h avec deux chiffres", () => {
    expect(formatAxisMinutes(0)).toBe("08:00");
    expect(formatAxisMinutes(255)).toBe("12:15");
    expect(formatAxisMinutes(720)).toBe("20:00");
    expect(formatAxisMinutes(960)).toBe("24:00");
  });
});

describe("hasPill et pillHasDino", () => {
  const span = (minutes: number) => ({ from: 240, to: 240 + minutes });

  it("donne une pastille à chaque bande en vue jour, à partir d'une heure en vue semaine", () => {
    expect(hasPill(span(30))).toBe(true);
    expect(hasPill(span(45), true)).toBe(false);
    expect(hasPill(span(60), true)).toBe(true);
  });

  it("ne pose un dino que dans une pastille qui a la place de ses 18 px", () => {
    expect(pillHasDino(span(30))).toBe(false);
    expect(pillHasDino(span(45))).toBe(true);
    expect(pillHasDino(span(45), true)).toBe(false);
    expect(pillHasDino(span(60), true)).toBe(true);
  });
});

describe("bandFade", () => {
  it("laisse pleine une bande entre deux cours", () => {
    expect(bandFade({ from: 255, to: 330 }, 62)).toEqual({ top: 0, bottom: 0 });
  });

  it("estompe vers minuit le créneau qui ferme la journée, opaque sur 48 px", () => {
    expect(bandFade({ from: 570, to: 960 }, 332)).toEqual({ top: 0, bottom: 284 });
  });

  it("estompe vers 8:00 le créneau qui ouvre la journée", () => {
    expect(bandFade({ from: 0, to: 60 }, 49)).toEqual({ top: 25, bottom: 0 });
  });

  it("garde opaque la moitié d'une bande courte, et le milieu d'une bande qui touche les deux bornes", () => {
    expect(bandFade({ from: 930, to: 960 }, 23)).toEqual({ top: 0, bottom: 12 });
    expect(bandFade({ from: 0, to: 960 }, 823)).toEqual({ top: 387.5, bottom: 387.5 });
  });
});
