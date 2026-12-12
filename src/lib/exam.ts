// Repérage des examens d'après l'intitulé, la description et la notation d'un cours
// (docs/SPEC.md, Périmètre; docs/ZEUS-ICS.md, Intitulés particuliers).
import type { Course } from "./snapshot.ts";

/**
 * Mots qui font d'un cours un examen, en minuscules et sans accents, avec l'étiquette
 * affichée sur la carte, telle qu'écrite par Zeus, et sa forme courte, pour les cartes
 * trop petites. Zeus écrit "EXAMEN" et "RATTRAPAGES" en intitulé; les autres viennent des
 * intitulés usuels des écoles ("Partiel", "QCM", "Soutenance", "Midterm", "Quiz").
 */
const KEYWORDS = {
  partiel: ["Partiel", "Part."],
  examen: ["Examen", "Exam"],
  exam: ["Examen", "Exam"],
  qcm: ["QCM", "QCM"],
  soutenance: ["Soutenance", "Sout."],
  rattrapage: ["Rattrapage", "Ratt."],
  midterm: ["Midterm", "Mid."],
  quiz: ["Quiz", "Quiz"],
  quizz: ["Quiz", "Quiz"],
} as const satisfies Record<string, readonly [string, string]>;

type Keyword = keyof typeof KEYWORDS;

export const EXAM_KEYWORDS = Object.keys(KEYWORDS) as Keyword[];

/**
 * Mots lus aussi dans la description. Pas "rattrapage": Zeus y note un cours rattrapé
 * ("RATTRAPAGE POUR UN AUTRE GROUPE"), pas une épreuve.
 */
const DESCRIPTION_KEYWORDS = EXAM_KEYWORDS.filter((keyword) => keyword !== "rattrapage");

const wordsPattern = (keywords: readonly string[]) =>
  // Mot entier, au singulier ou au pluriel en s, jamais fragment d'un autre mot
  new RegExp(`(?<!\\p{L})(${keywords.join("|")})s?(?!\\p{L})`, "u");

const TITLE_WORD = wordsPattern(EXAM_KEYWORDS);
const DESCRIPTION_WORD = wordsPattern(DESCRIPTION_KEYWORDS);

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Où l'examen a été repéré: le détail le dit. */
export type ExamSource = "title" | "description" | "graded" | "snapshot";

export interface ExamKind {
  /** Étiquette de la carte: "Partiel", "QCM", "TP noté"... */
  label: string;
  /** Forme courte lisible, pour une carte trop petite pour l'étiquette: "Part.", "Noté"... */
  short: string;
  source: ExamSource;
}

function keywordIn(text: string, pattern: RegExp): Keyword | null {
  return (pattern.exec(fold(text))?.[1] as Keyword | undefined) ?? null;
}

/**
 * Nature de l'examen, ou null pour un cours ordinaire: le premier mot-clé de l'intitulé,
 * sinon de la description, sinon l'activité notée ("TP noté", "Noté" sans type).
 */
export function examKind(
  course: Pick<Course, "title" | "description" | "graded" | "activityType">,
): ExamKind | null {
  for (const [text, pattern, source] of [
    [course.title, TITLE_WORD, "title"],
    [course.description, DESCRIPTION_WORD, "description"],
  ] as const) {
    const keyword = keywordIn(text, pattern);
    if (keyword) {
      const [label, short] = KEYWORDS[keyword];
      return { label, short, source };
    }
  }
  if (!course.graded) return null;
  return {
    label: course.activityType ? `${course.activityType} noté` : "Noté",
    short: "Noté",
    source: "graded",
  };
}

/**
 * Étiquette d'un cours marqué examen. "Examen" à défaut: un snapshot dont `isExam` ne vient
 * pas des règles ci-dessus garde une étiquette.
 */
export function examLabel(
  course: Pick<Course, "title" | "description" | "graded" | "activityType" | "isExam">,
): ExamKind | null {
  if (!course.isExam) return null;
  return examKind(course) ?? { label: "Examen", short: "Exam", source: "snapshot" };
}

/** Vrai si le titre contient un mot-clé d'examen, sans tenir compte de la casse ni des accents. */
export function isExamTitle(title: string): boolean {
  return TITLE_WORD.test(fold(title));
}
