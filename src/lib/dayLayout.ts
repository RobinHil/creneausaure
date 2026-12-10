// Placement des cours sur l'axe horaire des vues jour et semaine (docs/DESIGN.md).
import type { ClassId, Course } from "./snapshot.ts";
import { PARIS, localDateTime } from "./time.ts";
import { parisDate } from "./window.ts";

export const AXIS_START_HOUR = 8;
export const AXIS_END_HOUR = 20;
/** Échelle de la vue jour. */
export const PX_PER_MINUTE = 0.86;
/** Échelle de la vue semaine. */
export const WEEK_PX_PER_MINUTE = 0.98;
/** Longueur de l'axe en minutes, de 8:00 à 20:00. */
export const AXIS_MINUTES = (AXIS_END_HOUR - AXIS_START_HOUR) * 60;

/** Hauteur de l'axe 8:00-20:00 à cette échelle. */
export function axisHeight(pxPerMinute = PX_PER_MINUTE): number {
  return Math.round(AXIS_MINUTES * pxPerMinute);
}

/** Hauteur de l'axe en vue jour: 12 h à 0.86 px par minute. */
export const AXIS_HEIGHT = axisHeight();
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

/** Intervalle en minutes depuis 8:00 (de 0 à 720). */
export interface AxisSpan {
  from: number;
  to: number;
}

/** Horaires d'un cours sur l'axe, rognés à 8:00-20:00; null s'il est hors axe. */
export function axisSpan(course: Pick<Course, "start" | "end">): AxisSpan | null {
  const start = axisMinutes(new Date(course.start));
  // Fin déduite de la durée: un cours qui finit après minuit reste rogné à 20:00.
  const duration = (Date.parse(course.end) - Date.parse(course.start)) / 60_000;
  const from = Math.max(0, start);
  const to = Math.min(AXIS_MINUTES, start + duration);
  return to > from ? { from, to } : null;
}

/** Position d'un intervalle de l'axe en pixels, sans l'espace entre deux cours. */
export function spanBox({ from, to }: AxisSpan, pxPerMinute = PX_PER_MINUTE): CardBox {
  return {
    top: Math.round(from * pxPerMinute),
    height: Math.round((to - from) * pxPerMinute - CARD_GAP),
  };
}

/** Position d'un cours sur l'axe, rognée à 8:00-20:00; null s'il est hors axe. */
export function cardBox(
  course: Pick<Course, "start" | "end">,
  pxPerMinute = PX_PER_MINUTE,
): CardBox | null {
  const span = axisSpan(course);
  return span && spanBox(span, pxPerMinute);
}

/** Cours horaires d'une classe qui commencent ce jour-là (date civile de Paris), périodes exclues. */
export function coursesOn(courses: readonly Course[], date: string, classId: ClassId): Course[] {
  return courses.filter(
    (c) => c.classId === classId && !c.allDay && parisDate(new Date(c.start)) === date,
  );
}

/**
 * La période couvre ce jour: de la date de son début à celle de sa dernière
 * milliseconde, une fin à minuit pile n'empiétant pas sur le jour qu'elle ouvre.
 */
export function coversDate(period: Pick<Course, "start" | "end">, date: string): boolean {
  const first = parisDate(new Date(period.start));
  const last = parisDate(new Date(Date.parse(period.end) - 1));
  return first <= date && date <= last;
}

/** Périodes d'une classe (journée entière ou plusieurs jours) qui couvrent ce jour. */
export function periodsOn(courses: readonly Course[], date: string, classId: ClassId): Course[] {
  return courses.filter((c) => c.classId === classId && c.allDay && coversDate(c, date));
}

/** Cours et périodes d'une classe ce jour-là: la classe n'est pas libre si la liste est vide. */
export function eventsOn(courses: readonly Course[], date: string, classId: ClassId): Course[] {
  return [...periodsOn(courses, date, classId), ...coursesOn(courses, date, classId)];
}

/** Hauteur de la ligne de l'heure actuelle, centrée sur l'instant. */
const NOW_LINE = 2;

/**
 * Haut de la ligne de l'heure actuelle dans la vue du jour `date`; null un
 * autre jour qu'aujourd'hui ou hors de l'axe 8:00-20:00.
 */
export function nowLineTop(now: Date, date: string, pxPerMinute = PX_PER_MINUTE): number | null {
  if (parisDate(now) !== date) return null;
  const minutes = axisMinutes(now);
  if (minutes < 0 || minutes > AXIS_MINUTES) return null;
  return Math.round(minutes * pxPerMinute) - NOW_LINE / 2;
}

export type CourseStatus = "past" | "current" | "upcoming";

/** Un cours est en cours de son début inclus à sa fin exclue. */
export function courseStatus(course: Pick<Course, "start" | "end">, now: Date): CourseStatus {
  const t = now.getTime();
  if (Date.parse(course.end) <= t) return "past";
  return Date.parse(course.start) <= t ? "current" : "upcoming";
}

/** Boîte d'une heure de l'axe (10 px, interligne 1.5) autour de sa ligne, en px. */
export const HOUR_LABEL_ABOVE = 7;
const HOUR_LABEL_BELOW = 8;

/** Taille du dino posé sur l'axe par le marqueur de l'heure, en px. */
export const NOW_DINO_SIZE = 22;

/** Le dino du marqueur, centré sur la ligne de 2 px qui commence à nowTop, couvre l'heure à top. */
export function dinoCoversHour(nowTop: number, top: number): boolean {
  const dinoTop = nowTop + 1 - NOW_DINO_SIZE / 2;
  return dinoTop < top + HOUR_LABEL_BELOW && dinoTop + NOW_DINO_SIZE > top - HOUR_LABEL_ABOVE;
}
