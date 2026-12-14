// Filtre de classe sans objet (docs/DESIGN.md, Filtre de classe sans objet): un jour où
// les classes ont le même programme, ou aucun, n'a rien à filtrer.
import { eventsOn } from "./dayLayout.ts";
import type { ClassFilter } from "./preferences.ts";
import { CLASSES, type Course } from "./snapshot.ts";

/** Pourquoi le filtre n'a pas de sens ce jour-là: aucun cours, ou les mêmes pour toutes les classes. */
export type Useless = "empty" | "same";

/** Cours et périodes du jour d'une classe, réduits à ce qui les identifie, dans un ordre stable. */
function program(courses: readonly Course[], date: string, classId: Course["classId"]): string {
  return eventsOn(courses, date, classId)
    .map((course) => `${course.uid}|${course.start}|${course.end}`)
    .sort()
    .join("\n");
}

/**
 * Raison pour laquelle filtrer par classe n'a pas de sens le jour `date` (date civile de
 * Paris), ou null quand les classes diffèrent: aucun cours ni période pour toutes, ou
 * exactement les mêmes (même UID, mêmes horaires) pour toutes.
 */
export function filterUseless(courses: readonly Course[], date: string): Useless | null {
  const programs = CLASSES.map((c) => program(courses, date, c.id));
  if (!programs.every((p) => p === programs[0])) return null;
  return programs[0] === "" ? "empty" : "same";
}

/**
 * Filtre appliqué ce jour-là: celui que l'utilisateur a choisi, sauf quand il n'a pas de sens,
 * où les deux classes sont affichées sans effacer le choix mémorisé.
 */
export function effectiveFilter(
  courses: readonly Course[],
  date: string,
  filter: ClassFilter,
): ClassFilter {
  return filter !== null && filterUseless(courses, date) !== null ? null : filter;
}

/** Cours et périodes du jour que montrent les classes affichées avec ce filtre. */
export function visibleOn(courses: readonly Course[], date: string, filter: ClassFilter): Course[] {
  const shown = CLASSES.filter((c) => filter === null || c.id === filter);
  return shown.flatMap((c) => eventsOn(courses, date, c.id));
}
