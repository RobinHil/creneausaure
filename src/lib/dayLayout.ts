// Placement des cours sur l'axe horaire de la vue jour (docs/DESIGN.md).
import type { ClassId, Course } from "./snapshot.ts";
import { PARIS, localDateTime } from "./time.ts";
import { parisDate } from "./window.ts";

export const AXIS_START_HOUR = 8;
export const AXIS_END_HOUR = 20;
export const PX_PER_MINUTE = 0.86;
/** Hauteur de l'axe: 12 h à 0.86 px par minute. */
export const AXIS_HEIGHT = Math.round((AXIS_END_HOUR - AXIS_START_HOUR) * 60 * PX_PER_MINUTE);
/** Espace retiré au bas de chaque carte pour séparer deux cours consécutifs. */
const CARD_GAP = 3;

export interface CardBox {
  top: number;
  height: number;
}

/** Minutes écoulées depuis le début de l'axe, à l'heure de Paris. */
function axisMinutes(instant: Date): number {
  const { hour, minute } = localDateTime(instant, PARIS);
  return (hour - AXIS_START_HOUR) * 60 + minute;
}

/** Position d'un cours sur l'axe, rognée à 8:00-20:00; null s'il est hors axe. */
export function cardBox(course: Pick<Course, "start" | "end">): CardBox | null {
  const axisEnd = (AXIS_END_HOUR - AXIS_START_HOUR) * 60;
  const start = axisMinutes(new Date(course.start));
  // Fin déduite de la durée: un cours qui finit après minuit reste rogné à 20:00.
  const duration = (Date.parse(course.end) - Date.parse(course.start)) / 60_000;
  const from = Math.max(0, start);
  const to = Math.min(axisEnd, start + duration);
  if (to <= from) return null;
  return {
    top: Math.round(from * PX_PER_MINUTE),
    height: Math.round((to - from) * PX_PER_MINUTE - CARD_GAP),
  };
}

/** Cours d'une classe qui commencent ce jour-là (date civile de Paris). */
export function coursesOn(courses: readonly Course[], date: string, classId: ClassId): Course[] {
  return courses.filter((c) => c.classId === classId && parisDate(new Date(c.start)) === date);
}
