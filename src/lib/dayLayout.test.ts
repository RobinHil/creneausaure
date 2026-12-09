import { describe, expect, it } from "vitest";
import { AXIS_HEIGHT, cardBox, coursesOn } from "./dayLayout.ts";
import type { Course } from "./snapshot.ts";

const course = (classId: Course["classId"], start: string, end: string): Course => ({
  uid: `${classId}-${start}`,
  classId,
  title: "Cours",
  start,
  end,
  room: "",
  teacher: "",
  description: "",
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
