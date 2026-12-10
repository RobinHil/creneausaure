import { describe, expect, it } from "vitest";
import demo from "../data/demo-snapshot.json" with { type: "json" };
import type { Course, Snapshot } from "./snapshot.ts";
import { defaultWeekDay, mondayOf, weekDays } from "./week.ts";

const courses = (demo as Snapshot).courses;

const saturdayCourse = (start: string): Course => ({
  uid: start,
  classId: "dev",
  title: "Rattrapage",
  start,
  end: start.replace("T09", "T11"),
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

describe("defaultWeekDay", () => {
  it("ouvre sur la semaine en cours tant qu'aujourd'hui y a sa colonne", () => {
    expect(defaultWeekDay(new Date("2026-12-09T10:00:00+01:00"), courses)).toBe("2026-12-09");
    // Samedi 12: Challenge CTF, la colonne du samedi est affichée
    expect(defaultWeekDay(new Date("2026-12-12T10:30:00+01:00"), courses)).toBe("2026-12-12");
  });

  it("passe au lundi suivant un samedi sans cours ou un dimanche", () => {
    expect(defaultWeekDay(new Date("2026-12-05T10:00:00+01:00"), courses)).toBe("2026-12-07");
    expect(defaultWeekDay(new Date("2026-12-13T10:00:00+01:00"), courses)).toBe("2026-12-14");
  });
});

describe("weekDays", () => {
  it("trouve le lundi de la semaine, même un dimanche", () => {
    expect(mondayOf("2026-12-09")).toBe("2026-12-07");
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
  });

  it("montre lundi à vendredi quand le samedi n'a aucun cours", () => {
    expect(weekDays("2026-12-16", courses)).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
  });

  it("ajoute le samedi dès qu'une des classes y a cours", () => {
    // Challenge CTF, cyber, samedi 12 décembre
    expect(weekDays("2026-12-09", courses)).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
    expect(weekDays("2026-12-01", [saturdayCourse("2026-12-05T09:00:00+01:00")])).toHaveLength(6);
  });

  it("lit le samedi à l'heure de Paris", () => {
    // 23:30 UTC le vendredi 4 est déjà le samedi 5 à Paris; 23:30 UTC le samedi est dimanche.
    expect(weekDays("2026-12-01", [saturdayCourse("2026-12-04T23:30:00Z")])).toHaveLength(6);
    expect(weekDays("2026-12-01", [saturdayCourse("2026-12-05T23:30:00Z")])).toHaveLength(5);
    // Une période qui court sur le samedi n'ajoute pas sa colonne
    const entreprise = {
      ...saturdayCourse("2026-11-30T00:00:00+01:00"),
      end: "2026-12-06T22:45:00+01:00",
      allDay: true,
    };
    expect(weekDays("2026-12-01", [entreprise])).toHaveLength(5);
  });
});
