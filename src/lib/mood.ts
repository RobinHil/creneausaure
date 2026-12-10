// Humeur du dino d'en-tête selon le jour affiché (docs/DESIGN.md, Dinos).
import { eventsOn } from "./dayLayout.ts";
import { CLASSES, type Course } from "./snapshot.ts";

export type Mood = "content" | "inquiet" | "endormi";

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
