// Créneaux libres communs aux deux classes sur l'axe du jour (docs/SPEC.md, parcours 4).
import type { CSSProperties } from "react";
import {
  type Axis,
  type AxisSpan,
  CARD_GAP,
  type CardBox,
  type Fade,
  axisLength,
  axisSpan,
  coursesOn,
  layoutColumn,
  periodsOn,
  spanBox,
} from "./dayLayout.ts";
import { CLASSES, type Course } from "./snapshot.ts";
import type { Fit } from "./useFit.ts";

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

/** Hauteur minimale d'une bande dessinée, en px: plus courte, ce serait un trait. */
const MIN_BAND_HEIGHT = 8;
/** Hauteur minimale d'une bande, en px, pour sa pastille de 17 px entière, sans dino. */
const PILL_MIN_HEIGHT = 20;
/** Hauteur minimale d'une bande, en px, pour que sa pastille ait la place d'un dino de 18 px. */
const LARGE_DINO_MIN_HEIGHT = 32;

/** Bande d'un créneau libre telle qu'affichée sur l'axe du jour. */
export interface FreeBandLayout {
  slot: AxisSpan;
  /** Boîte en px, raccourcie pour garder l'espace entre deux cours avec les cartes voisines */
  box: CardBox;
  /** Estompage vers la borne de l'axe que touche le créneau */
  fade: Fade;
  /** Assez haute pour être dessinée; sinon, seul un lecteur d'écran l'annonce. */
  drawn: boolean;
  /** Porte sa pastille d'horaires, entière */
  pill: boolean;
  /**
   * Sa pastille porte un dino, de 12 px au moins: il tient dans les 20 px de hauteur de
   * toute pastille, la largeur seule en décide (`pickPillForm`).
   */
  dino: boolean;
  /** Sa pastille a de plus la place d'un dino de 18 px */
  largeDino: boolean;
}

/**
 * Bandes des créneaux libres du jour à cette échelle. Une bande s'arrête à l'espace entre
 * deux cours (CARD_GAP) des cartes affichées des deux classes, même relevées à leur hauteur
 * minimale ou remontées en bas de l'axe (D034): elle ne passe jamais sous une carte, et sa
 * pastille ne s'affiche qu'entière (#116).
 */
export function freeBands(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
): FreeBandLayout[] {
  const slots = freeSlots(courses, date, axis);
  if (slots.length === 0) return [];
  const cards = CLASSES.flatMap((c) =>
    layoutColumn(coursesOn(courses, date, c.id), pxPerMinute, axis),
  ).map(({ course, box }) => ({ span: axisSpan(course, axis)!, box }));
  return slots.map((slot) => {
    const span = spanBox(slot, pxPerMinute);
    let top = span.top;
    let bottom = span.top + span.height;
    // Aucune des deux classes n'a cours pendant le créneau: chaque carte le précède ou le suit.
    for (const { span: course, box } of cards) {
      if (course.to <= slot.from) top = Math.max(top, box.top + box.height + CARD_GAP);
      else bottom = Math.min(bottom, box.top - CARD_GAP);
    }
    const height = Math.max(0, bottom - top);
    const drawn = height >= MIN_BAND_HEIGHT;
    const pill = drawn && hasPill(slot, week) && height >= PILL_MIN_HEIGHT;
    return {
      slot,
      box: { top, height },
      fade: bandFade(slot, height, axis),
      drawn,
      pill,
      dino: pill,
      largeDino: pill && height >= LARGE_DINO_MIN_HEIGHT,
    };
  });
}

/** Pastilles du jour qui portent un dino, pour leur réserver un emplacement du tirage. */
export function dinoPills(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
): number {
  return freeBands(courses, date, pxPerMinute, axis, week).filter((band) => band.dino).length;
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

/** Hauteur où se centre la pastille d'une bande estompée d'un seul côté, en px. */
const PILL_ZONE = 48;

/**
 * Place de la pastille dans sa bande: toute la bande, ou ses 48 premiers px du côté opposé
 * à l'estompage, assez pour la pastille même là où la partie opaque est plus courte.
 */
export function pillZone({ top, bottom }: Fade, height: number) {
  const zone = Math.min(height, PILL_ZONE);
  if (top > 0 === bottom > 0) return { top: 0, bottom: 0 };
  return top > 0 ? { bottom: 0, height: zone } : { top: 0, height: zone };
}

/** Milieu de la pastille, depuis le haut de sa bande, en px. */
export function pillCenter(fade: Fade, height: number): number {
  const zone = pillZone(fade, height);
  if (zone.height === undefined) return height / 2;
  return zone.top === 0 ? zone.height / 2 : height - zone.height / 2;
}

/** Plus petite taille, en px, d'une pastille réduite: celle des plus petits horaires (docs/DESIGN.md). */
export const MIN_PILL_SIZE = 10;

/**
 * Forme de la pastille: horaires et dino de 18 px ("large"), horaires et dino de 12 px au
 * moins ("small"), horaires seuls, heure de début et dino de 12 px au moins ("startDino"),
 * heure de début seule, ou aucune.
 */
export type PillForm = "large" | "small" | "plain" | "startDino" | "start" | "none";

/** Mesure de chaque forme de pastille (`useFit`); `null` pour une forme que la bande n'a pas. */
export interface PillFits {
  large: Fit | null;
  small: Fit | null;
  plain: Fit;
  startDino: Fit | null;
  start: Fit;
}

/**
 * Forme à afficher d'après la mesure de chacune, de la plus complète à la plus courte: la
 * première qui tient, réduite au besoin; aucune, et la pastille est omise plutôt que
 * tranchée. Les horaires passent avant le dino: il ne manque que là où il reste moins de
 * 12 px une fois les horaires écrits.
 */
export function pickPillForm(fits: PillFits): { form: PillForm; style?: CSSProperties } {
  // La pastille garde son interligne de 1: seule la taille de la police est imposée.
  const sized = ({ style }: Fit) => (style ? { fontSize: style.fontSize } : undefined);
  for (const form of ["large", "small", "plain", "startDino", "start"] as const) {
    const fit = fits[form];
    if (fit && !fit.short) return { form, style: sized(fit) };
  }
  return { form: "none" };
}

/** "12:15" pour une minute de l'axe; minuit s'écrit "00:00". */
export function formatAxisMinutes(minutes: number, axis: Axis): string {
  const hour = (axis.start + Math.floor(minutes / 60)) % 24;
  return `${String(hour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Liste des bandes d'un jour, masquable depuis le menu Réglages (D045): masquée, elle
 * s'efface en fondu puis sort de l'arbre d'accessibilité (`visibility`), sans mise en page;
 * `isolate` lui donne son propre calque, comme les autres fondus (D040).
 */
export function freeBandsClass(shown: boolean): string {
  const motion =
    "isolate transition-[opacity,visibility] duration-150 ease-out motion-reduce:transition-none";
  return shown ? motion : `${motion} invisible opacity-0`;
}
