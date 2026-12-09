// Jours de la vue semaine (docs/SPEC.md, Périmètre).
import type { Course } from "./snapshot.ts";
import { addDays, daysSinceMonday, parisDate } from "./window.ts";

/** Lundi de la semaine de cette date. */
export function mondayOf(date: string): string {
  return addDays(date, -daysSinceMonday(date));
}

/** Lundi à vendredi de la semaine de `date`, plus le samedi s'il a au moins un cours. */
export function weekDays(date: string, courses: readonly Course[]): string[] {
  const monday = mondayOf(date);
  const days = [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset));
  const saturday = addDays(monday, 5);
  if (courses.some((c) => parisDate(new Date(c.start)) === saturday)) days.push(saturday);
  return days;
}
