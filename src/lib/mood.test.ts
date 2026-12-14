import { describe, expect, it } from "vitest";
import { dayMood, MOODS } from "./mood.ts";
import type { Course } from "./snapshot.ts";

function course(start: string, overrides: Partial<Course> = {}): Course {
  return {
    uid: start,
    classId: "cyber",
    title: "Réseaux",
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
    ...overrides,
  };
}

describe("dayMood", () => {
  it("est endormi sans aucun cours ce jour-là", () => {
    expect(dayMood([], "2026-12-09")).toBe("endormi");
    expect(dayMood([course("2026-12-10T10:00:00+01:00")], "2026-12-09")).toBe("endormi");
  });

  it("est inquiet s'il y a un examen, quelle que soit la classe", () => {
    const courses = [
      course("2026-12-09T08:00:00+01:00"),
      course("2026-12-09T14:00:00+01:00", { classId: "dev", isExam: true }),
    ];
    expect(dayMood(courses, "2026-12-09")).toBe("inquiet");
  });

  it("est content avec des cours sans examen", () => {
    const courses = [
      course("2026-12-09T08:00:00+01:00"),
      course("2026-12-10T08:00:00+01:00", { isExam: true }),
    ];
    expect(dayMood(courses, "2026-12-09")).toBe("content");
  });

  it("est content un jour couvert par une période, même sans cours", () => {
    const entreprise = course("2026-12-07T00:00:00+01:00", {
      end: "2026-12-11T22:45:00+01:00",
      allDay: true,
    });
    expect(dayMood([entreprise], "2026-12-09")).toBe("content");
    expect(dayMood([entreprise], "2026-12-12")).toBe("endormi");
  });

  it("range un cours au jour de Paris, pas d'UTC", () => {
    // 00:30 à Paris le 10, encore le 9 en UTC
    expect(dayMood([course("2026-12-09T23:30:00Z")], "2026-12-10")).toBe("content");
    expect(dayMood([course("2026-12-09T23:30:00Z")], "2026-12-09")).toBe("endormi");
  });
});

describe("humeurs", () => {
  it("connaissent la triste, que la règle du jour ne choisit jamais", () => {
    expect(MOODS).toContain("triste");
    const jours = [
      [],
      [course("2026-12-09T09:00:00+01:00")],
      [course("2026-12-09T09:00:00+01:00", { isExam: true })],
    ];
    for (const courses of jours) expect(dayMood(courses, "2026-12-09")).not.toBe("triste");
  });
});
