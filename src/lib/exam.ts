// Repérage des examens d'après le titre du cours (docs/SPEC.md, Fonctionnalités).

/** Mots qui font d'un cours un examen, en minuscules et sans accents. */
export const EXAM_KEYWORDS = ["partiel", "examen", "qcm", "soutenance"] as const;

// Mot entier, au singulier ou au pluriel en s, jamais fragment d'un autre mot
const EXAM_WORD = new RegExp(`(?<!\\p{L})(?:${EXAM_KEYWORDS.join("|")})s?(?!\\p{L})`, "u");

/** Vrai si le titre contient un mot-clé d'examen, sans tenir compte de la casse ni des accents. */
export function isExamTitle(title: string): boolean {
  const folded = title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return EXAM_WORD.test(folded);
}
