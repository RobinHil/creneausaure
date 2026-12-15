// Places libres de l'axe d'un jour où poser un dino à leur mesure (#79, D049): ni carte, ni
// pastille de bande libre, avec de l'air autour.
import { cardKey } from "./cardRoom.ts";
import { type Axis, axisHeight, coursesOn, layoutColumn } from "./dayLayout.ts";
import type { DaySlots } from "./drawDinos.ts";
import { type FreeBandLayout, freeBands, pillCenter } from "./freeSlots.ts";
import type { ClassFilter } from "./preferences.ts";
import { CLASSES, type Course } from "./snapshot.ts";

/** Colonne d'une place: les deux classes à la fois, ou l'une d'elles par son rang (0 cyber, 1 dev). */
export type SpotColumn = "both" | 0 | 1;

/** Place libre de l'axe, en px depuis son haut. */
export interface DinoSpot {
  /** Identité de la place, stable quand l'échelle ou la largeur changent: jour, colonne, carte qui la précède */
  key: string;
  top: number;
  height: number;
  column: SpotColumn;
  /** Clé de l'autre place de la même bande, de l'autre côté de l'étiquette horaire (D060) */
  with?: string;
}

/** Clé d'une pastille de bande libre: son dino et son sens se retrouvent par elle. */
export function pillKey(date: string, axis: Axis, from: number): string {
  // `from` compte les minutes depuis le début de l'axe, qui change d'un affichage à l'autre.
  return `pill:${date}:${axis.start * 60 + from}`;
}

/** Air gardé autour des cartes (ombre de 3 px, anneau de focus de 5 px) et des pastilles, en px. */
const CLEARANCE = 8;

/** Demi-hauteur d'une pastille de bande, dino de 18 px compris, en px. */
const PILL_HALF = 12;

/**
 * Hauteur minimale d'une place: celle du plus petit dino, 12 px (#143, le CSS de `dino-place`
 * le masque en dessous, docs/DESIGN.md). Les 8 px d'air autour des cartes et des pastilles
 * sont déjà retirés de la place.
 */
export const MIN_SPOT_HEIGHT = 12;

/**
 * Hauteur minimale de chacune des deux places d'une bande, de part et d'autre de son étiquette
 * horaire (D060): en dessous, la bande garde sa seule plus grande place.
 */
export const PAIR_SPOT_HEIGHT = 24;

/** Milieu de la pastille d'une bande, depuis le haut de l'axe, en px. */
const pillMiddle = ({ box, fade }: FreeBandLayout) => box.top + pillCenter(fade, box.height);

/** Intervalle vertical [haut, bas), en px. */
type Interval = readonly [number, number];

/** `from` privé de chaque intervalle de `taken`. */
function subtract(from: readonly Interval[], taken: readonly Interval[]): Interval[] {
  let rest = [...from];
  for (const [top, bottom] of taken) {
    rest = rest.flatMap(([a, b]): Interval[] => {
      if (bottom <= a || top >= b) return [[a, b]];
      const parts: Interval[] = [];
      if (top > a) parts.push([a, top]);
      if (bottom < b) parts.push([bottom, b]);
      return parts;
    });
  }
  return rest;
}

const size = ([top, bottom]: Interval) => bottom - top;

/** Hauteur de la place que l'intervalle donne, bords arrondis à l'intérieur au pixel entier. */
const whole = ([top, bottom]: Interval) => Math.floor(bottom) - Math.ceil(top);

/**
 * Places d'un jour sur son axe, de haut en bas: là où les deux classes sont libres (sous une
 * bande libre, ou sur un jour sans cours), une place sur toute la largeur, hors de la
 * pastille (la plus grande des deux parts qu'elle laisse, ou les deux, au-dessus et en
 * dessous de l'étiquette horaire, quand chacune fait 24 px au moins, D060); là où une seule
 * l'est, une place dans sa colonne. Les places plus basses que `MIN_SPOT_HEIGHT` ne comptent pas. Seules les
 * heures des cours et l'échelle comptent: la largeur, inconnue ici, borne le dino en CSS.
 * Filtre de classe actif (D048): une seule colonne sur toute la largeur, sans bande libre.
 */
export function dinoSpots(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
  filter: ClassFilter = null,
): DinoSpot[] {
  const height = axisHeight(pxPerMinute, axis);
  // Cartes affichées de chaque colonne, relevées à leur hauteur minimale comprises (D044).
  const columns = CLASSES.map((c) =>
    layoutColumn(coursesOn(courses, date, c.id), pxPerMinute, axis),
  );
  const laid = columns.flat();
  const taken = columns.map((cards) =>
    cards.map(({ box }): Interval => [box.top - CLEARANCE, box.top + box.height + CLEARANCE]),
  );
  const free = taken.map((cards) => subtract([[0, height]], cards));
  // Une seule classe affichée: ses places libres prennent toute la largeur.
  const only = CLASSES.findIndex((c) => c.id === filter);
  const common = only === -1 ? subtract(free[0]!, taken[1]!) : free[only]!;
  const pills = (only === -1 ? freeBands(courses, date, pxPerMinute, axis, week) : [])
    .filter((band) => band.pill)
    .map((band): Interval => {
      const center = pillMiddle(band);
      return [center - PILL_HALF - CLEARANCE, center + PILL_HALF + CLEARANCE];
    });

  const spots: DinoSpot[] = [];
  // Bords au pixel entier, à l'intérieur de la place.
  const add = ([from, to]: Interval, column: SpotColumn): DinoSpot | null => {
    const top = Math.ceil(from);
    const height = Math.floor(to) - top;
    if (height < MIN_SPOT_HEIGHT) return null;
    // La carte qui finit le plus bas au-dessus de la place la nomme: l'échelle déplace les
    // places, pas leur voisine. Deux places sous la même carte se distinguent par leur rang.
    const bottom = ({ box }: (typeof laid)[number]) => box.top + box.height;
    const above = laid
      .filter((card) => bottom(card) <= top)
      .reduce<(typeof laid)[number] | null>(
        (best, card) => (best && bottom(best) >= bottom(card) ? best : card),
        null,
      );
    const base = `spot:${date}:${column}:${above?.course.uid ?? "debut"}`;
    const twins = spots.filter((spot) => spot.key.replace(/#\d+$/, "") === base).length;
    const spot = { key: twins ? `${base}#${twins}` : base, top, height, column };
    spots.push(spot);
    return spot;
  };
  for (const both of common) {
    const parts = subtract([both], pills);
    // Une place par intervalle commun; à égalité, celle du bas, sous la pastille.
    const largest = parts.reduce<Interval | null>(
      (best, part) => (best && size(best) > size(part) ? best : part),
      null,
    );
    if (!largest) continue;
    const first = add(largest, "both");
    // Une pastille au milieu, de la place de part et d'autre: deux dinos autour de l'étiquette
    // (D060). La plus grande garde sa clé d'avant, l'autre prend celle d'un jumeau.
    const other = parts.length === 2 ? parts.find((part) => part !== largest) : undefined;
    if (!first || !other || whole(other) < PAIR_SPOT_HEIGHT || whole(largest) < PAIR_SPOT_HEIGHT) {
      continue;
    }
    const second = add(other, "both");
    if (second) {
      first.with = second.key;
      second.with = first.key;
    }
  }
  if (only === -1) {
    free.forEach((own, column) => {
      for (const part of subtract(own, common)) add(part, column as 0 | 1);
    });
  }
  const order = (column: SpotColumn) => (column === "both" ? -1 : column);
  return spots.sort((a, b) => a.top - b.top || order(a.column) - order(b.column));
}

/**
 * Où se pose en gros le dino d'une carte: à 85 % de sa largeur, et à 28 px au plus du bas
 * (ou au milieu d'une carte plus courte).
 */
const CARD_DINO_X = 0.85;
const CARD_DINO_RISE = 28;

/** Milieu horizontal d'une place dans son jour, en largeur de jour. */
const SPOT_X: Record<SpotColumn, number> = { both: 0.5, 0: 0.25, 1: 0.75 };

/**
 * Emplacements de l'axe d'un jour pour le tirage (placeDinos): pastilles qui portent un dino,
 * dans l'ordre des bandes, places libres, puis cartes de `rooms` (clés des cartes qui ont la
 * place d'un dino, mesurée à l'écran), chacun à son milieu, les cartes à l'endroit où leur dino se pose en général.
 */
export function daySlots(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
  filter: ClassFilter = null,
  rooms: ReadonlySet<string> = new Set(),
): DaySlots {
  const height = axisHeight(pxPerMinute, axis);
  const pills = (filter === null ? freeBands(courses, date, pxPerMinute, axis, week) : [])
    .filter((band) => band.dino)
    .map((band) => ({
      key: pillKey(date, axis, band.slot.from),
      x: 0.5,
      y: pillMiddle(band) / height,
    }));
  const spots = dinoSpots(courses, date, pxPerMinute, axis, week, filter).map((spot) => ({
    key: spot.key,
    x: SPOT_X[spot.column],
    y: (spot.top + spot.height / 2) / height,
    ...(spot.with === undefined ? {} : { with: spot.with }),
  }));
  // Colonne de chaque classe: une moitié du jour, ou le jour entier pour la classe seule.
  const only = CLASSES.findIndex((c) => c.id === filter);
  const cards = CLASSES.flatMap((c, column) =>
    layoutColumn(coursesOn(courses, date, c.id), pxPerMinute, axis).flatMap(
      ({ course, box, lane }) => {
        const key = cardKey(date, course);
        if (!rooms.has(key)) return [];
        const start = only === -1 ? column / 2 : 0;
        const span = only === -1 ? 0.5 : 1;
        return [
          {
            key,
            // Le dino se pose dans le coin bas droit de la carte (cardRoom).
            x: start + (span * (lane.index + CARD_DINO_X)) / lane.count,
            y: (box.top + box.height - Math.min(box.height / 2, CARD_DINO_RISE)) / height,
          },
        ];
      },
    ),
  );
  return { pills, spots, cards };
}
