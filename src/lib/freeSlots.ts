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

/** En vue semaine, durée minimale d'un créneau du milieu de journée pour porter sa pastille, en minutes. */
const WEEK_PILL_MINUTES = 60;

/**
 * La bande porte une pastille: toujours en vue jour; en vue semaine, à partir d'une heure,
 * ou quelle que soit sa durée quand elle ouvre ou ferme la journée (D058): la place mesurée
 * décide alors seule de sa forme, sans cas propre au début ou à la fin.
 */
export function hasPill(slot: AxisSpan, axis: Axis, week = false): boolean {
  if (!week || slot.to - slot.from >= WEEK_PILL_MINUTES) return true;
  return slot.from === 0 || slot.to === axisLength(axis);
}

/** Hauteur minimale d'une bande dessinée, en px: plus courte, ce serait un trait. */
const MIN_BAND_HEIGHT = 8;
/** Hauteur minimale d'une bande, en px, pour que sa pastille ait la place d'un dino de 18 px. */
const LARGE_DINO_MIN_HEIGHT = 32;

/** Bordure de 1 px de la pastille, en haut et en bas, en px. */
const PILL_BORDER = 2;

/** Formes compactes: sans bordure ni marge verticale, à la hauteur de leur texte (D059). */
const isCompact = (form: PillForm) => form === "compact" || form === "compactStart";

/**
 * Hauteur de la pastille d'une forme, en em du texte: l'interligne de 1, plus les marges
 * verticales de 0,18 em (0,2 em en vue semaine) de chaque côté, avec un dino qui l'emporte
 * sur l'interligne quand il est plus haut (1,2 em le petit, 1,64 em le grand, 1,8 em en
 * vue semaine). Les mêmes valeurs que `Pill` (FreeBand.tsx).
 */
function pillHeightEm(form: PillForm, week = false): number {
  if (isCompact(form)) return 1;
  const padding = week ? 0.4 : 0.36;
  const dino =
    form === "large" ? (week ? 1.8 : 1.64) : form === "small" || form === "startDino" ? 1.2 : 1;
  return Math.max(1, dino) + padding;
}

/** Taille prévue du texte d'une pastille, en px: 11 en vue jour, 10 en vue semaine. */
const pillDesignedSize = (week = false) => (week ? 10 : 11);

/**
 * Taille du texte, en px, à laquelle la pastille de cette forme tient dans une bande de
 * `height` px: la taille prévue si elle y tient déjà, sinon la plus grande au pas de 0,5 px
 * qui y tient, `null` sous `MIN_PILL_SIZE`. La hauteur de la pastille suit celle du texte
 * (marges et dino en em), comme sa largeur. Une forme compacte n'a ni contour ni marge:
 * sa hauteur est celle du texte, soit 10 px au moins.
 */
export function pillSizeForHeight(form: PillForm, height: number, week = false): number | null {
  const designed = pillDesignedSize(week);
  const room = height - (isCompact(form) ? 0 : PILL_BORDER);
  const em = pillHeightEm(form, week);
  if (room >= em * designed - 0.01) return designed;
  const size = Math.floor((room / em) * 2) / 2;
  return size < MIN_PILL_SIZE ? null : size;
}

/** Bande d'un créneau libre telle qu'affichée sur l'axe du jour. */
export interface FreeBandLayout {
  slot: AxisSpan;
  /** Boîte en px, raccourcie pour garder l'espace entre deux cours avec les cartes voisines */
  box: CardBox;
  /** Estompage vers la borne de l'axe que touche le créneau */
  fade: Fade;
  /** Assez haute pour être dessinée; sinon, seul un lecteur d'écran l'annonce. */
  drawn: boolean;
  /** Porte sa pastille d'horaires, entière: la plus petite (forme compacte comprise) y tient */
  pill: boolean;
  /** Sa pastille n'a que la forme compacte: la bande est trop basse pour les horaires seuls */
  compact: boolean;
  /**
   * Sa pastille porte un dino, de 12 px au moins: la bande a la hauteur de la pastille à
   * petit dino réduite à 10 px, la largeur décide du reste (`pickPillForm`).
   */
  dino: boolean;
  /** Sa pastille a de plus la place d'un dino de 18 px */
  largeDino: boolean;
}

/**
 * Bandes des créneaux libres du jour à cette échelle. Une bande s'arrête à l'espace entre
 * deux cours (CARD_GAP) des cartes affichées des deux classes, même relevées à leur hauteur
 * minimale ou remontées en bas de l'axe (D034): elle ne passe jamais sous une carte, et sa
 * pastille ne s'affiche qu'entière (#116). Celle qui ferme la journée n'a pas de cours
 * après elle: elle garde cet espace et va jusqu'à la borne de l'axe, où son estompage finit
 * (D067).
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
    // Le dernier créneau de l'axe n'a aucune carte à distance à garder dessous.
    let bottom = span.top + span.height + (slot.to === axisLength(axis) ? CARD_GAP : 0);
    // Aucune des deux classes n'a cours pendant le créneau: chaque carte le précède ou le suit.
    for (const { span: course, box } of cards) {
      if (course.to <= slot.from) top = Math.max(top, box.top + box.height + CARD_GAP);
      else bottom = Math.min(bottom, box.top - CARD_GAP);
    }
    const height = Math.max(0, bottom - top);
    const drawn = height >= MIN_BAND_HEIGHT;
    // Hauteur: la plus petite pastille, compacte à 10 px, puis horaires seuls, puis avec le petit dino.
    const pill =
      drawn && hasPill(slot, axis, week) && pillSizeForHeight("compact", height, week) !== null;
    return {
      slot,
      box: { top, height },
      fade: bandFade(slot, height, axis),
      drawn,
      pill,
      compact: pill && pillSizeForHeight("plain", height, week) === null,
      dino: pill && pillSizeForHeight("small", height, week) !== null,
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
 * heure de début seule, puis, dans une bande trop basse pour elle, horaires ("compact") ou
 * heure de début ("compactStart") sans contour ni marge verticale, ou aucune.
 */
export type PillForm =
  "large" | "small" | "plain" | "startDino" | "start" | "compact" | "compactStart" | "none";

/** Mesure de chaque forme de pastille (`useFit`); `null` pour une forme que la bande n'a pas. */
export interface PillFits {
  large: Fit | null;
  small: Fit | null;
  plain: Fit;
  startDino: Fit | null;
  start: Fit;
  /** Formes compactes, que seule une bande trop basse pour `start` porte */
  compact?: Fit | null;
  compactStart?: Fit | null;
}

/** Place de la pastille dans sa bande, que la hauteur de la bande borne (`pillSizeForHeight`). */
export interface PillRoom {
  /** Hauteur de la bande, en px */
  height: number;
  /** Vue semaine: pastille en 10 px */
  week?: boolean;
}

/**
 * Forme à afficher d'après la mesure de chacune, de la plus complète à la plus courte: la
 * première qui tient en largeur et en hauteur, réduite au besoin; aucune, et la pastille est
 * omise plutôt que tranchée. Les horaires passent avant le dino: il ne manque que là où il
 * reste moins de 12 px une fois les horaires écrits; les formes compactes ferment la chaîne,
 * pour la bande où l'heure de début n'a plus la hauteur de sa pastille. La largeur donne la taille de `fits`; la
 * hauteur de la bande (`room`) la borne encore, la plus petite des deux l'emportant, car la
 * largeur d'une forme réduite ne fait que diminuer.
 */
export function pickPillForm(
  fits: PillFits,
  room?: PillRoom,
): { form: PillForm; style?: CSSProperties } {
  const designed = pillDesignedSize(room?.week);
  const forms = [
    "large",
    "small",
    "plain",
    "startDino",
    "start",
    "compact",
    "compactStart",
  ] as const;
  for (const form of forms) {
    const fit = fits[form];
    if (!fit || fit.short) continue;
    const wide = fit.style ? parseFloat(fit.style.fontSize as string) : designed;
    const high = room ? pillSizeForHeight(form, room.height, room.week) : designed;
    if (high === null) continue;
    const size = Math.min(wide, high);
    // La pastille garde son interligne de 1: seule la taille de la police est imposée.
    return { form, style: size < designed ? { fontSize: `${size}px` } : undefined };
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
