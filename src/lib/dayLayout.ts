// Placement des cours sur l'axe horaire des vues jour et semaine (docs/DESIGN.md).
import type { CSSProperties } from "react";
import type { ClassId, Course } from "./snapshot.ts";
import { PARIS, localDateTime } from "./time.ts";
import { parisDate } from "./window.ts";

/** Bornes de l'axe en heures pleines depuis minuit du jour affiché; 24 est le minuit qui le clôt. */
export interface Axis {
  start: number;
  end: number;
}

/** Plage toujours couverte, de 8:00 à 20:00: un jour sans cours tôt ni tard. */
export const BASE_AXIS: Axis = { start: 8, end: 20 };

/**
 * Échelle de référence, en px par minute: celle des calculs faits avant la première mesure
 * de l'axe, qui prend ensuite toute la hauteur disponible (axisScale).
 */
export const PX_PER_MINUTE = 0.86;
/**
 * Classes de l'axe des vues jour et semaine: il prend la hauteur que l'écran laisse sous
 * l'en-tête. En portrait, la journée entière tient toujours dans l'écran; en paysage, l'axe
 * garde au moins 432 px et la page défile en dessous.
 */
export const AXIS_FILL = "relative min-h-0 flex-1 landscape:min-h-[432px]";

/** Longueur de l'axe en minutes. */
export function axisLength({ start, end }: Axis): number {
  return (end - start) * 60;
}

/** Hauteur de l'axe à cette échelle. */
export function axisHeight(pxPerMinute: number, axis: Axis): number {
  return Math.round(axisLength(axis) * pxPerMinute);
}

/** Échelle de l'axe qui occupe cette hauteur, en px par minute. */
export function axisScale(height: number, axis: Axis): number {
  return height / axisLength(axis);
}

/** Minutes depuis minuit, à l'heure de Paris. */
function dayMinutes(instant: Date): number {
  const { hour, minute } = localDateTime(instant, PARIS);
  return hour * 60 + minute;
}

/**
 * Axe des jours `dates`: au moins 8:00-20:00, étendu à l'heure pleine qui précède le
 * premier début et à celle qui suit la dernière fin de leurs cours (minuit au plus).
 */
export function axisFor(courses: readonly Course[], dates: readonly string[]): Axis {
  let { start, end } = BASE_AXIS;
  for (const course of courses) {
    if (course.allDay || !dates.includes(parisDate(new Date(course.start)))) continue;
    const from = dayMinutes(new Date(course.start));
    const to = from + (Date.parse(course.end) - Date.parse(course.start)) / 60_000;
    start = Math.min(start, Math.floor(from / 60));
    end = Math.max(end, Math.min(24, Math.ceil(to / 60)));
  }
  return { start, end };
}

/** "8:00" pour une heure de l'axe; minuit, à ses deux bouts, s'écrit "00:00". */
export function formatAxisHour(hour: number): string {
  return hour % 24 === 0 ? "00:00" : `${hour}:00`;
}

/**
 * Espace retiré au bas de chaque carte et de chaque bande libre pour séparer deux cours
 * consécutifs, ou un cours et une bande: celui de deux colonnes, qui tient l'ombre de 3 px
 * d'un cours en cours et l'anneau de focus de 5 px (#116).
 */
export const CARD_GAP = 8;
/**
 * Hauteur minimale d'une carte, en px: celle d'un cours de 30 minutes à 0.98 px par minute,
 * la plus petite que D029 dispose avec son titre et son heure de début, même serrés dans une
 * voie étroite, quand l'axe entier tient sur un petit écran (#69); la carte déborde alors
 * sur la suite de l'axe.
 */
export const MIN_CARD_HEIGHT = 26;

export interface CardBox {
  top: number;
  height: number;
}

/** Intervalle en minutes depuis le début de l'axe. */
export interface AxisSpan {
  from: number;
  to: number;
}

/**
 * Horaires d'un cours sur l'axe, et s'il a été rogné à minuit. L'axe commence toujours à
 * l'heure pleine qui précède le premier cours du jour (axisFor): seule sa fin peut rogner.
 */
export interface CourseSpan extends AxisSpan {
  /** Le cours finit après minuit. */
  cutEnd: boolean;
}

/** Horaires d'un cours sur l'axe, rognés à ses bornes; null s'il est hors axe. */
export function axisSpan(course: Pick<Course, "start" | "end">, axis: Axis): CourseSpan | null {
  const start = dayMinutes(new Date(course.start)) - axis.start * 60;
  // Fin déduite de la durée: un cours qui finit après minuit reste rogné à minuit.
  const end = start + (Date.parse(course.end) - Date.parse(course.start)) / 60_000;
  const length = axisLength(axis);
  const from = Math.max(0, start);
  const to = Math.min(length, end);
  return to > from ? { from, to, cutEnd: end > length } : null;
}

/** Longueur de l'estompage d'une carte rognée par une borne de l'axe, en px. */
const CARD_FADE = 24;

/** Estompages d'une carte, en px depuis son haut et son bas; 0 du côté qui n'est pas rogné. */
export interface Fade {
  top: number;
  bottom: number;
}

/**
 * Une carte rognée à minuit s'estompe vers le bas de l'axe sur 24 px, ou sur le tiers de sa
 * hauteur quand elle est plus courte.
 */
export function cardFade({ cutEnd }: CourseSpan, height: number): Fade {
  return { top: 0, bottom: cutEnd ? Math.min(CARD_FADE, Math.floor(height / 3)) : 0 };
}

/**
 * Masque qui estompe une carte ou une bande de l'opaque au transparent vers son haut et son
 * bas, sur les longueurs données en px; aucun sans estompage. Pour une carte, il couvre aussi
 * l'espace retiré sous la boîte (`gap`): l'estompage finit sur la borne de l'axe, et l'ombre
 * d'un cours en cours, à droite et en bas, reste dans le masque. Une bande libre, rognée à sa
 * boîte et qui va elle-même jusqu'à la borne, le prend à 0: sinon la fin de l'estompage
 * tomberait hors de la bande et le bas resterait presque opaque (D067).
 */
export function fadeStyle({ top, bottom }: Fade, gap = CARD_GAP): CSSProperties | undefined {
  if (top <= 0 && bottom <= 0) return undefined;
  const stops = [
    ...(top > 0 ? ["transparent 0", `#000 ${top}px`] : ["#000 0"]),
    ...(bottom > 0 ? [`#000 calc(100% - ${bottom}px)`, "transparent 100%"] : ["#000 100%"]),
  ];
  return {
    maskImage: `linear-gradient(${stops.join(", ")})`,
    maskSize: gap > 0 ? `100% calc(100% + ${gap}px)` : "100% 100%",
    maskRepeat: "repeat-x",
    maskClip: "no-clip",
  };
}

/**
 * Position d'un intervalle de l'axe en pixels, sans l'espace entre deux cours: ses deux
 * bords arrondis chacun, pour que l'espace jusqu'à l'intervalle qui le suit soit exact.
 */
export function spanBox({ from, to }: AxisSpan, pxPerMinute: number): CardBox {
  const top = Math.round(from * pxPerMinute);
  return { top, height: Math.round(to * pxPerMinute) - top - CARD_GAP };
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
 * pas. Le chevauchement se juge sur les horaires et sur les cartes affichées: une carte
 * relevée à la hauteur minimale, ou remontée en bas de l'axe, qui atteindrait la carte
 * suivante ou lui laisserait moins que l'espace entre deux cours passe à côté d'elle
 * plutôt que dessous (#115, #116). Résultat trié par début puis
 * par voie, l'ordre de tabulation.
 */
export function layoutColumn(
  courses: readonly Course[],
  pxPerMinute: number,
  axis: Axis,
): PlacedCourse[] {
  const bottom = axisHeight(pxPerMinute, axis) - CARD_GAP;
  const cards = courses
    .map((course) => ({ course, span: axisSpan(course, axis) }))
    .filter((c): c is { course: Course; span: CourseSpan } => c.span !== null)
    .sort((a, b) => a.span.from - b.span.from)
    .map(({ course, span }) => {
      const fitted = spanBox(span, pxPerMinute);
      // Relevée à la hauteur minimale, une carte du bas de l'axe remonte pour ne pas en sortir.
      const height = Math.max(MIN_CARD_HEIGHT, fitted.height);
      const box = { top: Math.max(0, Math.min(fitted.top, bottom - height)), height };
      return { course, span, box };
    });
  const placed: PlacedCourse[] = [];
  let group: PlacedCourse[] = [];
  /** Fin du dernier cours de chaque voie du groupe en cours: en minutes et en px. */
  let lanes: { to: number; bottom: number }[] = [];
  const free = (lane: (typeof lanes)[number], span: CourseSpan, box: CardBox) =>
    lane.to <= span.from && lane.bottom + CARD_GAP <= box.top;
  const closeGroup = () => {
    for (const p of group) p.lane.count = lanes.length;
    group = [];
    lanes = [];
  };
  for (const { course, span, box } of cards) {
    if (lanes.length > 0 && lanes.every((lane) => free(lane, span, box))) closeGroup();
    const end = { to: span.to, bottom: box.top + box.height };
    let index = lanes.findIndex((lane) => free(lane, span, box));
    if (index === -1) index = lanes.push(end) - 1;
    else lanes[index] = end;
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
  pxPerMinute: number,
  axis: Axis,
): CardBox | null {
  const mark = nowTop ?? firstTop;
  if (mark === null) return null;
  const top = Math.max(0, Math.round(mark - REVEAL_BEFORE * pxPerMinute));
  const bottom = Math.min(
    axisHeight(pxPerMinute, axis),
    Math.round(mark + REVEAL_AFTER * pxPerMinute),
  );
  return { top, height: bottom - top };
}

/** Hauteur de la ligne de l'heure actuelle, centrée sur l'instant. */
const NOW_LINE = 2;

/**
 * Haut de la ligne de l'heure actuelle dans la vue du jour `date`; null un
 * autre jour qu'aujourd'hui ou hors de l'axe.
 */
export function nowLineTop(
  now: Date,
  date: string,
  pxPerMinute: number,
  axis: Axis,
): number | null {
  if (parisDate(now) !== date) return null;
  const minutes = dayMinutes(now) - axis.start * 60;
  if (minutes < 0 || minutes > axisLength(axis)) return null;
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
