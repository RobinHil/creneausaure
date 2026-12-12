import { describe, expect, it } from "vitest";
import {
  activityBadge,
  extraDescription,
  formatActivity,
  formatCourseLabel,
  formatCourseWhen,
  formatDayHead,
  formatDuration,
  formatShared,
  formatShortDayHead,
  formatShortDayTitle,
  formatDayTitle,
  formatTime,
  formatTimeRange,
  formatTitle,
  formatUpdatedAt,
  formatUpdatedOn,
  formatWeekTitle,
  formatPlace,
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

  it("écrit en entier la tête de chaque jour de la semaine, et l'abrège à part", () => {
    expect(formatDayHead("2026-12-07")).toBe("Lundi 7");
    expect(formatDayHead("2026-12-09")).toBe("Mercredi 9");
    expect(formatDayHead("2026-12-12")).toBe("Samedi 12");
    expect(formatShortDayHead("2026-12-09")).toBe("Mer 9");
    expect(formatShortDayHead("2026-12-12")).toBe("Sam 12");
  });

  it("abrège le titre du jour au seul nom du jour", () => {
    expect(formatShortDayTitle("2026-12-09")).toBe("mer. 9 décembre");
    expect(formatShortDayTitle("2026-09-30")).toBe("mer. 30 septembre");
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
      rooms: ["KB-604"],
      teacher: "",
      activityType: "",
      graded: false,
      online: false,
      onlineUrl: "",
      description: "",
      isExam: false,
      allDay: false,
    };
    expect(formatCourseLabel(course)).toBe("Cyber, Réseaux, 10:00 - 12:00, KB-604");
    expect(formatCourseLabel({ ...course, classId: "dev", rooms: [] })).toBe(
      "Dev, Réseaux, 10:00 - 12:00",
    );
    expect(formatCourseLabel({ ...course, title: "ENTREPRISE", rooms: [], allDay: true })).toBe(
      "Cyber, En entreprise, toute la journée",
    );
    // L'étiquette d'examen complète, telle qu'écrite, après la classe.
    expect(formatCourseLabel({ ...course, title: "Partiel Réseaux", isExam: true })).toBe(
      "Cyber, Partiel, Partiel Réseaux, 10:00 - 12:00, KB-604",
    );
    expect(formatCourseLabel({ ...course, isExam: true })).toBe(
      "Cyber, Examen, Réseaux, 10:00 - 12:00, KB-604",
    );
    expect(formatCourseLabel({ ...course, activityType: "TP", graded: true })).toBe(
      "Cyber, TP noté, Réseaux, 10:00 - 12:00, KB-604",
    );
    // Une activité notée a l'étiquette "TP noté", sans pastille de type qui la répète.
    expect(formatCourseLabel({ ...course, activityType: "TP", graded: true, isExam: true })).toBe(
      "Cyber, TP noté, Réseaux, 10:00 - 12:00, KB-604",
    );
    // Carte trop courte: pas de pastille, donc pas de type entre l'étiquette et le titre.
    expect(
      formatCourseLabel(
        { ...course, title: "QCM", isExam: true, activityType: "TD", graded: false },
        { activity: false },
      ),
    ).toBe("Cyber, QCM, QCM, 10:00 - 12:00, KB-604");
    // Cours commun: la marque sans texte, dite à la fin.
    expect(formatCourseLabel(course, { others: ["dev"] })).toBe(
      "Cyber, Réseaux, 10:00 - 12:00, KB-604, cours commun avec Dev",
    );
    expect(formatCourseLabel({ ...course, rooms: [], online: true })).toBe(
      "Cyber, Réseaux, 10:00 - 12:00, Distanciel",
    );
    expect(formatCourseLabel({ ...course, rooms: ["SA103", "SA104"] })).toBe(
      "Cyber, Réseaux, 10:00 - 12:00, SA103, SA104",
    );
  });

  it("écrit le type d'activité et la notation", () => {
    const activity = (activityType: Course["activityType"], graded: boolean) =>
      formatActivity({ activityType, graded });
    expect(activity("TP", true)).toBe("TP noté");
    expect(activity("TD", false)).toBe("TD");
    expect(activity("", true)).toBe("Noté");
    expect(activity("", false)).toBe("");
  });

  it("ne répète pas en pastille un type que l'intitulé donne déjà", () => {
    const badge = (title: string, activityType: Course["activityType"], graded = false) =>
      activityBadge({ title, activityType, graded, description: "", isExam: false });
    expect(badge("TP Réseaux", "TP")).toBe("");
    expect(badge("TP Réseaux", "TP", true)).toBe("TP noté");
    expect(badge("Réseaux", "TD")).toBe("TD");
    expect(badge("STD", "TD")).toBe("TD");
  });

  it("ne répète pas en pastille un type que l'étiquette d'examen donne déjà", () => {
    const course = { title: "Réseaux", description: "", isExam: true } as const;
    expect(activityBadge({ ...course, activityType: "TP", graded: true })).toBe("");
    expect(
      activityBadge({ ...course, title: "Partiel Réseaux", activityType: "TD", graded: false }),
    ).toBe("TD");
  });

  it("écrit la durée d'un cours, sans coupure entre le nombre et l'unité", () => {
    const duration = (start: string, end: string) =>
      formatDuration({ start: `2026-12-09T${start}:00+01:00`, end: `2026-12-09T${end}:00+01:00` });
    const nbsp = String.fromCharCode(0xa0);
    expect(duration("10:00", "12:00")).toBe(`2${nbsp}h`);
    expect(duration("10:00", "11:30")).toBe(`1${nbsp}h${nbsp}30`);
    expect(duration("10:15", "11:00")).toBe(`45${nbsp}min`);
    expect(duration("10:00", "11:05")).toBe(`1${nbsp}h${nbsp}05`);
  });

  it("nomme les autres classes d'un cours commun", () => {
    expect(formatShared([])).toBe("");
    expect(formatShared(["dev"])).toBe("Cours commun avec Dev");
    expect(formatShared(["cyber", "dev"])).toBe("Cours commun avec Cyber et Dev");
  });

  it("masque une description qui ne fait que répéter le type d'activité", () => {
    const description = (text: string) =>
      extraDescription({ description: text, activityType: "TP", graded: true });
    expect(description("TP Noté")).toBe("");
    expect(description("tp  note")).toBe("");
    expect(description("TP Noté en binôme")).toBe("TP Noté en binôme");
    expect(extraDescription({ description: "Délégués", activityType: "", graded: false })).toBe(
      "Délégués",
    );
  });

  it("écrit le lieu: distanciel ou salles séparées par des virgules", () => {
    expect(formatPlace({ online: true, rooms: [] })).toBe("Distanciel");
    expect(formatPlace({ online: false, rooms: ["SA103", "SA104"] })).toBe("SA103, SA104");
    expect(formatPlace({ online: false, rooms: [] })).toBe("");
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
