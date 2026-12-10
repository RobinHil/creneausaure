import { describe, expect, it } from "vitest";
import { compareCourses, type Course } from "./snapshot.ts";

const course = (uid: string, classId: Course["classId"], start: string): Course => ({
  uid,
  classId,
  title: uid,
  start,
  end: start,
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

describe("compareCourses", () => {
  it("trie par début puis par classe", () => {
    const courses = [
      course("c", "dev", "2026-12-09T08:30:00+01:00"),
      course("d", "cyber", "2026-12-09T10:00:00+01:00"),
      course("b", "cyber", "2026-12-09T08:30:00+01:00"),
      course("a", "dev", "2026-12-08T14:00:00+01:00"),
    ];
    expect(courses.sort(compareCourses).map((c) => c.uid)).toEqual(["a", "b", "c", "d"]);
  });

  it("compare les instants, pas le texte, autour du changement d'heure", () => {
    const first = course("premier", "dev", "2026-10-25T02:30:00+02:00");
    const second = course("second", "cyber", "2026-10-25T02:15:00+01:00");
    expect([second, first].sort(compareCourses).map((c) => c.uid)).toEqual(["premier", "second"]);
  });
});
