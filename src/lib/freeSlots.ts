// Créneaux libres communs aux deux classes sur l'axe 8:00-20:00 (docs/SPEC.md, parcours 4).
import { AXIS_MINUTES, AXIS_START_HOUR, type AxisSpan, axisSpan, coursesOn } from "./dayLayout.ts";
import { CLASSES, type Course } from "./snapshot.ts";

/** Durée minimale d'un créneau libre affiché, en minutes. */
export const MIN_FREE_MINUTES = 30;

/** Intervalles d'au moins 30 minutes où aucune des deux classes n'a cours ce jour-là. */
export function freeSlots(courses: readonly Course[], date: string): AxisSpan[] {
  const day = CLASSES.flatMap((c) => coursesOn(courses, date, c.id));
  // Jour sans aucun cours: c'est l'état vide, pas un créneau libre de 12 h.
  if (day.length === 0) return [];
  const busy = day.map(axisSpan).filter((span) => span !== null);
  busy.sort((a, b) => a.from - b.from);

  const slots: AxisSpan[] = [];
  let cursor = 0;
  for (const span of [...busy, { from: AXIS_MINUTES, to: AXIS_MINUTES }]) {
    if (span.from - cursor >= MIN_FREE_MINUTES) slots.push({ from: cursor, to: span.from });
    cursor = Math.max(cursor, span.to);
  }
  return slots;
}

/** "12:15" pour une minute de l'axe. */
export function formatAxisMinutes(minutes: number): string {
  const hour = AXIS_START_HOUR + Math.floor(minutes / 60);
  return `${String(hour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
