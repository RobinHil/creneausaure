// Créneaux libres communs aux deux classes sur l'axe 8:00-20:00 (docs/SPEC.md, parcours 4).
import {
  AXIS_MINUTES,
  AXIS_START_HOUR,
  type AxisSpan,
  PX_PER_MINUTE,
  WEEK_PX_PER_MINUTE,
  axisSpan,
  coursesOn,
  periodsOn,
  spanBox,
} from "./dayLayout.ts";
import { CLASSES, type Course } from "./snapshot.ts";

/** Durée minimale d'un créneau libre affiché, en minutes. */
const MIN_FREE_MINUTES = 30;

/**
 * Intervalles d'au moins 30 minutes où aucune des deux classes n'a cours ce jour-là.
 * Une classe en période (entreprise, férié) est occupée toute la journée: aucun créneau.
 */
export function freeSlots(courses: readonly Course[], date: string): AxisSpan[] {
  if (CLASSES.some((c) => periodsOn(courses, date, c.id).length > 0)) return [];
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

/** En vue semaine, durée minimale d'un créneau pour porter sa pastille, en minutes. */
const WEEK_PILL_MINUTES = 60;

/** La bande porte une pastille: toujours en vue jour, à partir d'une heure en vue semaine. */
export function hasPill(slot: AxisSpan, week = false): boolean {
  return !week || slot.to - slot.from >= WEEK_PILL_MINUTES;
}

/** Hauteur minimale d'une bande, en px, pour que sa pastille ait la place d'un dino de 18 px. */
const DINO_PILL_MIN_HEIGHT = 32;

/** La pastille de la bande porte un dino: les plus courtes n'en ont pas la place. */
export function pillHasDino(slot: AxisSpan, week = false): boolean {
  const { height } = spanBox(slot, week ? WEEK_PX_PER_MINUTE : PX_PER_MINUTE);
  return hasPill(slot, week) && height >= DINO_PILL_MIN_HEIGHT;
}

/** Pastilles du jour qui portent un dino, pour leur réserver un emplacement du tirage. */
export function dinoPills(courses: readonly Course[], date: string, week = false): number {
  return freeSlots(courses, date).filter((slot) => pillHasDino(slot, week)).length;
}

/** "12:15" pour une minute de l'axe. */
export function formatAxisMinutes(minutes: number): string {
  const hour = AXIS_START_HOUR + Math.floor(minutes / 60);
  return `${String(hour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
