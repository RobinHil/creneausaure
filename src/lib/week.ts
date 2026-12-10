// Jours de la vue semaine (docs/SPEC.md, Périmètre).
import type { Course } from "./snapshot.ts";
import { defaultDay } from "./defaultDay.ts";
import { addDays, daysSinceMonday, parisDate } from "./window.ts";

/** Lundi de la semaine de cette date. */
export function mondayOf(date: string): string {
  return addDays(date, -daysSinceMonday(date));
}

/**
 * Jour retenu à l'ouverture de la vue semaine: aujourd'hui si sa colonne est affichée
 * (lundi à vendredi, samedi avec cours), sinon le lundi suivant.
 */
export function defaultWeekDay(now: Date, courses: readonly Course[]): string {
  const today = parisDate(now);
  return weekDays(today, courses).includes(today) ? today : defaultDay(now);
}

/**
 * Lundi à vendredi de la semaine de `date`, plus le samedi s'il a au moins un cours
 * horaire: une période qui court sur le week-end ne l'affiche pas.
 */
export function weekDays(date: string, courses: readonly Course[]): string[] {
  const monday = mondayOf(date);
  const days = [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset));
  const saturday = addDays(monday, 5);
  if (courses.some((c) => !c.allDay && parisDate(new Date(c.start)) === saturday))
    days.push(saturday);
  return days;
}
