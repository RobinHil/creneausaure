import { describe, expect, it } from "vitest";
import {
  formatCourseLabel,
  formatCourseWhen,
  formatDayHead,
  formatDayTitle,
  formatTime,
  formatTimeRange,
  formatTitle,
  formatUpdatedAt,
  formatUpdatedOn,
  formatWeekTitle,
} from "./format.ts";
import type { Course } from "./snapshot.ts";

describe("format", () => {
  it("écrit le jour en toutes lettres", () => {
    expect(formatDayTitle("2026-12-09")).toBe("mercredi 9 décembre");
    expect(formatDayTitle("2027-01-01")).toBe("vendredi 1 janvier");
  });

  it("titre la semaine du lundi au vendredi", () => {
    expect(formatWeekTitle("2026-12-07")).toBe("Semaine du 7 au 11 décembre");
    expect(formatWeekTitle("2026-11-30")).toBe("Semaine du 30 novembre au 4 décembre");
    expect(formatWeekTitle("2026-12-28")).toBe("Semaine du 28 décembre au 1 janvier");
  });

  it("abrège la tête de chaque jour de la semaine", () => {
    expect(formatDayHead("2026-12-07")).toBe("Lun 7");
    expect(formatDayHead("2026-12-09")).toBe("Mer 9");
    expect(formatDayHead("2026-12-12")).toBe("Sam 12");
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

  it("écrit la date de mise à jour seule, pour le bandeau des données périmées", () => {
    expect(formatUpdatedOn("2026-12-07T00:31:00+01:00")).toBe("7 déc. à 00:31");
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
      allDay: false,
    };
    expect(formatCourseLabel(course)).toBe("Cyber, Réseaux, 10:00 - 12:00, KB-604");
    expect(formatCourseLabel({ ...course, classId: "dev", room: "" })).toBe(
      "Dev, Réseaux, 10:00 - 12:00",
    );
    expect(formatCourseLabel({ ...course, title: "ENTREPRISE", room: "", allDay: true })).toBe(
      "Cyber, En entreprise, toute la journée",
    );
    expect(formatCourseLabel({ ...course, title: "Partiel Réseaux", isExam: true })).toBe(
      "Cyber, Examen, Partiel Réseaux, 10:00 - 12:00, KB-604",
    );
  });

  it("écrit les jours d'une période, sa fin à minuit pile comptant pour la veille", () => {
    const period = (start: string, end: string) => ({ start, end, allDay: true });
    expect(formatCourseWhen(period("2026-11-30T00:00:00+01:00", "2026-12-04T22:45:00+01:00"))).toBe(
      "Du lundi 30 novembre au vendredi 4 décembre",
    );
    expect(formatCourseWhen(period("2026-12-07T00:15:00+01:00", "2026-12-13T00:00:00+01:00"))).toBe(
      "Du lundi 7 décembre au samedi 12 décembre",
    );
    expect(formatCourseWhen(period("2026-12-15T00:00:00+01:00", "2026-12-15T23:30:00+01:00"))).toBe(
      "Mardi 15 décembre, toute la journée",
    );
    expect(formatCourseWhen(period("2026-12-08T00:00:00+01:00", "2026-12-09T00:00:00+01:00"))).toBe(
      "Mardi 8 décembre, toute la journée",
    );
  });

  it("rend lisible l'intitulé ENTREPRISE et garde les autres titres", () => {
    expect(formatTitle({ title: "ENTREPRISE" })).toBe("En entreprise");
    expect(formatTitle({ title: "Férié" })).toBe("Férié");
    expect(formatTitle({ title: "EXAMEN" })).toBe("EXAMEN");
    expect(formatTitle({ title: "constructor" })).toBe("constructor");
  });

  it("écrit le jour et les horaires d'un cours à l'heure de Paris", () => {
    const course = {
      start: "2026-12-09T10:15:00+01:00",
      end: "2026-12-09T12:15:00+01:00",
      allDay: false,
    };
    expect(formatTimeRange(course)).toBe("10:15 - 12:15");
    expect(formatCourseWhen(course)).toBe("Mercredi 9 décembre, 10:15 - 12:15");
    // 23:30 UTC le 8 est déjà le 9 à Paris
    expect(
      formatCourseWhen({
        start: "2026-12-08T23:30:00Z",
        end: "2026-12-09T00:30:00Z",
        allDay: false,
      }),
    ).toBe("Mercredi 9 décembre, 00:30 - 01:30");
  });
});
