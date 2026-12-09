import { describe, expect, it } from "vitest";
import { EXAM_KEYWORDS, isExamTitle } from "./exam.ts";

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
    expect(EXAM_KEYWORDS).toEqual(["partiel", "examen", "qcm", "soutenance"]);
  });
});
