// Placement des cours sur l'axe horaire des vues jour et semaine (docs/DESIGN.md).
import type { CSSProperties } from "react";
import type { ClassId, Course } from "./snapshot.ts";
import { PARIS, localDateTime } from "./time.ts";
import { parisDate } from "./window.ts";

export const AXIS_START_HOUR = 8;
/** Fin de l'axe: minuit, écrit "24:00" pour rester sur le jour affiché. */
export const AXIS_END_HOUR = 24;
/** Échelle de la vue jour. */
export const PX_PER_MINUTE = 0.86;
/** Échelle de la vue semaine. */
export const WEEK_PX_PER_MINUTE = 0.98;
/** Longueur de l'axe en minutes, de 8:00 à 24:00. */
export const AXIS_MINUTES = (AXIS_END_HOUR - AXIS_START_HOUR) * 60;

/** Hauteur de l'axe 8:00-24:00 à cette échelle. */
export function axisHeight(pxPerMinute = PX_PER_MINUTE): number {
  return Math.round(AXIS_MINUTES * pxPerMinute);
}

/** Hauteur de l'axe en vue jour: 16 h à 0.86 px par minute. */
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

/** Intervalle en minutes depuis 8:00 (de 0 à 960). */
export interface AxisSpan {
  from: number;
  to: number;
}

/** Horaires d'un cours sur l'axe, et les bornes de l'axe qui l'ont rogné. */
export interface CourseSpan extends AxisSpan {
  /** Le cours commence avant 8:00. */
  cutStart: boolean;
  /** Le cours finit après minuit. */
  cutEnd: boolean;
}

/** Horaires d'un cours sur l'axe, rognés à 8:00-24:00; null s'il est hors axe. */
export function axisSpan(course: Pick<Course, "start" | "end">): CourseSpan | null {
  const start = axisMinutes(new Date(course.start));
  // Fin déduite de la durée: un cours qui finit après minuit reste rogné à 24:00.
  const end = start + (Date.parse(course.end) - Date.parse(course.start)) / 60_000;
  const from = Math.max(0, start);
  const to = Math.min(AXIS_MINUTES, end);
  return to > from ? { from, to, cutStart: start < 0, cutEnd: end > AXIS_MINUTES } : null;
}

/** Longueur de l'estompage d'une carte rognée par une borne de l'axe, en px. */
const CARD_FADE = 24;

/** Estompages d'une carte, en px depuis son haut et son bas; 0 du côté qui n'est pas rogné. */
export interface Fade {
  top: number;
  bottom: number;
}

/**
 * Une carte rognée par une borne de l'axe s'estompe vers ce bord sur 24 px, ou sur le
 * tiers de sa hauteur (le quart si elle l'est des deux côtés) quand elle est plus courte.
 */
export function cardFade({ cutStart, cutEnd }: CourseSpan, height: number): Fade {
  const length = Math.min(CARD_FADE, Math.floor(height / (cutStart && cutEnd ? 4 : 3)));
  return { top: cutStart ? length : 0, bottom: cutEnd ? length : 0 };
}

/**
 * Masque qui estompe une carte ou une bande de l'opaque au transparent vers son haut et son
 * bas, sur les longueurs données en px; aucun sans estompage. Il couvre aussi l'espace de
 * 3 px retiré sous la boîte: l'estompage finit sur la borne de l'axe, et l'ombre d'un
 * cours en cours, à droite et en bas, reste dans le masque.
 */
export function fadeStyle({ top, bottom }: Fade): CSSProperties | undefined {
  if (top <= 0 && bottom <= 0) return undefined;
  const stops = [
    ...(top > 0 ? ["transparent 0", `#000 ${top}px`] : ["#000 0"]),
    ...(bottom > 0 ? [`#000 calc(100% - ${bottom}px)`, "transparent 100%"] : ["#000 100%"]),
  ];
  return {
    maskImage: `linear-gradient(${stops.join(", ")})`,
    maskSize: `100% calc(100% + ${CARD_GAP}px)`,
    maskRepeat: "repeat-x",
    maskClip: "no-clip",
  };
}

/** Position d'un intervalle de l'axe en pixels, sans l'espace entre deux cours. */
export function spanBox({ from, to }: AxisSpan, pxPerMinute = PX_PER_MINUTE): CardBox {
  return {
    top: Math.round(from * pxPerMinute),
    height: Math.round((to - from) * pxPerMinute - CARD_GAP),
  };
}

/** Voie d'un cours parmi les cours parallèles de sa colonne: rang depuis la gauche et nombre de voies. */
export interface Lane {
  index: number;
  count: number;
}

export interface PlacedCourse {
  course: Course;
  box: CardBox;
  lane: Lane;
  /** Estompage vers la borne de l'axe qui a rogné le cours */
  fade: Fade;
}

/**
 * Place les cours d'une colonne sur l'axe: les cours qui se chevauchent, même en
 * chaîne, forment un groupe dont chaque cours prend la première voie libre; toutes
 * les voies d'un groupe ont la même largeur. Deux cours bout à bout ne se chevauchent
 * pas. Résultat trié par début puis par voie, l'ordre de tabulation.
 */
export function layoutColumn(
  courses: readonly Course[],
  pxPerMinute = PX_PER_MINUTE,
): PlacedCourse[] {
  const spans = courses
    .map((course) => ({ course, span: axisSpan(course) }))
    .filter((c): c is { course: Course; span: CourseSpan } => c.span !== null)
    .sort((a, b) => a.span.from - b.span.from);
  const placed: PlacedCourse[] = [];
  let group: PlacedCourse[] = [];
  /** Fin du dernier cours de chaque voie du groupe en cours */
  let laneEnds: number[] = [];
  const closeGroup = () => {
    for (const p of group) p.lane.count = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const { course, span } of spans) {
    if (laneEnds.length > 0 && span.from >= Math.max(...laneEnds)) closeGroup();
    let index = laneEnds.findIndex((end) => end <= span.from);
    if (index === -1) index = laneEnds.push(span.to) - 1;
    else laneEnds[index] = span.to;
    const box = spanBox(span, pxPerMinute);
    const p = { course, box, lane: { index, count: 1 }, fade: cardFade(span, box.height) };
    group.push(p);
    placed.push(p);
  }
  closeGroup();
  // Deux cours de même début prennent des voies croissantes: l'ordre reste début puis voie.
  return placed;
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

/** Cours et périodes d'une classe ce jour-là: la classe n'est pas libre si la liste en a un. */
export function eventsOn(courses: readonly Course[], date: string, classId: ClassId): Course[] {
  return [...periodsOn(courses, date, classId), ...coursesOn(courses, date, classId)];
}

/** Contexte montré avant et après le repère de l'ouverture, en minutes. */
const REVEAL_BEFORE = 30;
const REVEAL_AFTER = 180;

/**
 * Partie de l'axe à montrer en entier à l'ouverture de la vue jour: de 30 minutes avant
 * l'heure actuelle, si elle est sur l'axe, ou avant le premier cours, à 3 heures après;
 * null sans l'un ni l'autre. Hauteurs en px.
 */
export function revealBox(
  nowTop: number | null,
  firstTop: number | null,
  pxPerMinute = PX_PER_MINUTE,
): CardBox | null {
  const mark = nowTop ?? firstTop;
  if (mark === null) return null;
  const top = Math.max(0, Math.round(mark - REVEAL_BEFORE * pxPerMinute));
  const bottom = Math.min(axisHeight(pxPerMinute), Math.round(mark + REVEAL_AFTER * pxPerMinute));
  return { top, height: bottom - top };
}

/** Hauteur de la ligne de l'heure actuelle, centrée sur l'instant. */
const NOW_LINE = 2;

/**
 * Haut de la ligne de l'heure actuelle dans la vue du jour `date`; null un
 * autre jour qu'aujourd'hui ou hors de l'axe 8:00-24:00.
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
