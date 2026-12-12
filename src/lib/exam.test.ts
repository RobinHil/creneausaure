import { describe, expect, it } from "vitest";
import demo from "../data/demo-snapshot.json" with { type: "json" };
import { EXAM_KEYWORDS, examKind, examLabel, isExamTitle } from "./exam.ts";
import type { Course } from "./snapshot.ts";

describe("isExamTitle", () => {
  it.each([
    "Partiel Cryptographie",
    "Examen final",
    "QCM Réseaux",
    "Soutenance projet",
    "PARTIEL DE RATTRAPAGE",
    "Révision des partiels",
    "Examens blancs",
    "QCMs de rentrée",
    "Soutenances de stage",
    "ÉXAMEN",
    "Pré-soutenance",
    "Algorithmique (QCM)",
    "Bases de données: examen",
    "Partiel2",
  ])("repère « %s »", (title) => {
    expect(isExamTitle(title)).toBe(true);
  });

  it.each([
    "Algorithmique",
    "Examinateur invité",
    "Correction partielle",
    "Différentielles partielles",
    "QCMath",
    "Soutenancement",
    "Préexamen",
    "",
  ])("ne repère pas « %s »", (title) => {
    expect(isExamTitle(title)).toBe(false);
  });

  it("tient la liste des mots-clés dans une seule constante", () => {
    expect(EXAM_KEYWORDS).toEqual([
      "partiel",
      "examen",
      "exam",
      "qcm",
      "soutenance",
      "rattrapage",
      "midterm",
      "quiz",
      "quizz",
    ]);
  });

  it.each(["EXAMEN", "RATTRAPAGES", "Final exam", "Midterm C++", "Quiz Linux"])(
    "repère l'intitulé Zeus ou usuel « %s »",
    (title) => {
      expect(isExamTitle(title)).toBe(true);
    },
  );
});

describe("examKind", () => {
  const course = (fields: Partial<Course>) => ({
    title: "Réseaux",
    description: "",
    graded: false,
    activityType: "" as const,
    ...fields,
  });

  it.each([
    ["Partiel Cryptographie", "Partiel", "Part."],
    ["QCM Bases de données", "QCM", "QCM"],
    ["EXAMEN", "Examen", "Exam"],
    ["Final exam", "Examen", "Exam"],
    ["Soutenance de stage", "Soutenance", "Sout."],
    ["RATTRAPAGES", "Rattrapage", "Ratt."],
    ["Midterm C++", "Midterm", "Mid."],
    ["Quiz Linux", "Quiz", "Quiz"],
    // Le premier mot-clé de l'intitulé l'emporte.
    ["PARTIEL DE RATTRAPAGE", "Partiel", "Part."],
  ])("étiquette « %s » en %s, %s en court", (title, label, short) => {
    expect(examKind(course({ title }))).toEqual({ label, short, source: "title" });
  });

  it("lit la description quand l'intitulé ne dit rien", () => {
    expect(examKind(course({ description: "QCM en début de séance" }))).toEqual({
      label: "QCM",
      short: "QCM",
      source: "description",
    });
  });

  it("ne prend pas pour une épreuve un cours rattrapé, noté dans la description", () => {
    expect(examKind(course({ description: "RATTRAPAGE POUR UN AUTRE GROUPE" }))).toBeNull();
  });

  it("étiquette une activité notée par son type, Noté sans type", () => {
    expect(examKind(course({ activityType: "TP", graded: true }))).toEqual({
      label: "TP noté",
      short: "Noté",
      source: "graded",
    });
    expect(examKind(course({ activityType: "TD", graded: true }))?.label).toBe("TD noté");
    expect(examKind(course({ graded: true }))?.label).toBe("Noté");
  });

  it("laisse un cours ordinaire sans étiquette", () => {
    expect(examKind(course({ activityType: "TD" }))).toBeNull();
  });

  it("donne Examen à défaut à un cours marqué examen sans mot-clé", () => {
    expect(examLabel({ ...course({}), isExam: true })).toEqual({
      label: "Examen",
      short: "Exam",
      source: "snapshot",
    });
    expect(examLabel({ ...course({ title: "Partiel" }), isExam: false })).toBeNull();
  });

  it("marque dans la démonstration exactement les cours que les règles repèrent", () => {
    for (const c of demo.courses as Course[]) {
      expect(c.isExam, c.title).toBe(examKind(c) !== null);
    }
  });
});
