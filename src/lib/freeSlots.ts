// Créneaux libres communs aux deux classes sur l'axe du jour (docs/SPEC.md, parcours 4).
import {
  type Axis,
  type AxisSpan,
  type Fade,
  axisLength,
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
export function freeSlots(courses: readonly Course[], date: string, axis: Axis): AxisSpan[] {
  if (CLASSES.some((c) => periodsOn(courses, date, c.id).length > 0)) return [];
  const day = CLASSES.flatMap((c) => coursesOn(courses, date, c.id));
  // Jour sans aucun cours: c'est l'état vide, pas un créneau libre de 12 h.
  if (day.length === 0) return [];
  const busy = day.map((course) => axisSpan(course, axis)).filter((span) => span !== null);
  busy.sort((a, b) => a.from - b.from);

  const slots: AxisSpan[] = [];
  let cursor = 0;
  const end = axisLength(axis);
  for (const span of [...busy, { from: end, to: end }]) {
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

/** La pastille de la bande porte un dino à cette échelle: les plus courtes n'en ont pas la place. */
export function pillHasDino(slot: AxisSpan, pxPerMinute: number, week = false): boolean {
  const { height } = spanBox(slot, pxPerMinute);
  return hasPill(slot, week) && height >= DINO_PILL_MIN_HEIGHT;
}

/** Pastilles du jour qui portent un dino, pour leur réserver un emplacement du tirage. */
export function dinoPills(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
): number {
  return freeSlots(courses, date, axis).filter((slot) => pillHasDino(slot, pxPerMinute, week))
    .length;
}

/** Part opaque d'une bande qui touche une borne de l'axe, où se pose sa pastille, en px. */
const BAND_OPAQUE = 48;

/**
 * Le créneau qui ouvre la journée (depuis le début de l'axe) ou qui la ferme (jusqu'à sa
 * fin) s'estompe vers cette borne: opaque sur 48 px, ou sur sa moitié si elle est plus
 * courte, du côté du cours voisin, puis en dégradé jusqu'au bord. Longueurs en px.
 */
export function bandFade(slot: AxisSpan, height: number, axis: Axis): Fade {
  const opensDay = slot.from === 0;
  const closesDay = slot.to === axisLength(axis);
  if (!opensDay && !closesDay) return { top: 0, bottom: 0 };
  const opaque = Math.min(BAND_OPAQUE, Math.floor(height / 2));
  const length = (height - opaque) / (opensDay && closesDay ? 2 : 1);
  return { top: opensDay ? length : 0, bottom: closesDay ? length : 0 };
}

/** "12:15" pour une minute de l'axe; minuit s'écrit "00:00". */
export function formatAxisMinutes(minutes: number, axis: Axis): string {
  const hour = (axis.start + Math.floor(minutes / 60)) % 24;
  return `${String(hour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Liste des bandes d'un jour, masquable depuis le menu du thème (D045): masquée, elle
 * s'efface en fondu puis sort de l'arbre d'accessibilité (`visibility`), sans mise en page;
 * `isolate` lui donne son propre calque, comme les autres fondus (D040).
 */
export function freeBandsClass(shown: boolean): string {
  const motion =
    "isolate transition-[opacity,visibility] duration-150 ease-out motion-reduce:transition-none";
  return shown ? motion : `${motion} invisible opacity-0`;
}
