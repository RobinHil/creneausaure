// Humeur du dino d'en-tête selon le jour affiché (docs/DESIGN.md, Dinos).
import { eventsOn } from "./dayLayout.ts";
import { CLASSES, type Course } from "./snapshot.ts";

/**
 * Humeurs que savent dessiner les sept dinos (`Dinos.tsx`). `moodOf` n'en choisit
 * que trois: la triste (D050) vient du lieu, cartes et détail d'un cours, pas du jour.
 */
export const MOODS = ["content", "inquiet", "endormi", "triste"] as const;
export type Mood = (typeof MOODS)[number];

/**
 * Règle d'humeur, seul endroit à changer pour la modifier: endormi sans aucun
 * cours, inquiet s'il y a un examen, content sinon.
 */
function moodOf(dayCourses: readonly Course[]): Mood {
  if (dayCourses.length === 0) return "endormi";
  if (dayCourses.some((course) => course.isExam)) return "inquiet";
  return "content";
}

/** Humeur du jour `date` (date civile de Paris), cyber et dev confondus, périodes comprises. */
export function dayMood(courses: readonly Course[], date: string): Mood {
  return moodOf(CLASSES.flatMap((c) => eventsOn(courses, date, c.id)));
}
