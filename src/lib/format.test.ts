import { describe, expect, it } from "vitest";
import { formatCourseLabel, formatDayTitle, formatTime, formatUpdatedAt } from "./format.ts";
import type { Course } from "./snapshot.ts";

describe("format", () => {
  it("écrit le jour en toutes lettres", () => {
    expect(formatDayTitle("2026-12-09")).toBe("mercredi 9 décembre");
    expect(formatDayTitle("2027-01-01")).toBe("vendredi 1 janvier");
  });

  it("écrit l'heure de Paris sur 24 h", () => {
    expect(formatTime(new Date("2026-12-09T07:05:00Z"))).toBe("08:05");
    expect(formatTime(new Date("2026-07-01T16:30:00Z"))).toBe("18:30");
  });

  it("écrit la mention de mise à jour depuis generatedAt", () => {
    expect(formatUpdatedAt("2026-12-09T00:31:00+01:00")).toBe("mis à jour le 9 déc. à 00:31");
    // 23:31 UTC le 8 est déjà le 9 à Paris
    expect(formatUpdatedAt("2026-12-08T23:31:00Z")).toBe("mis à jour le 9 déc. à 00:31");
  });

  it("annonce une carte par sa classe, sa matière, ses horaires et sa salle", () => {
    const course: Course = {
      uid: "reseaux",
      classId: "cyber",
      title: "Réseaux",
      start: "2026-12-09T10:00:00+01:00",
      end: "2026-12-09T12:00:00+01:00",
      room: "KB-604",
      teacher: "",
      description: "",
      isExam: false,
    };
    expect(formatCourseLabel(course)).toBe("Cyber, Réseaux, 10:00 à 12:00, salle KB-604");
    expect(formatCourseLabel({ ...course, classId: "dev", room: "" })).toBe(
      "Dev, Réseaux, 10:00 à 12:00",
    );
    expect(formatCourseLabel({ ...course, title: "Partiel Réseaux", isExam: true })).toBe(
      "Examen, Cyber, Partiel Réseaux, 10:00 à 12:00, salle KB-604",
    );
  });
});
