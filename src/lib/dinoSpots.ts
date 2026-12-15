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
  /**
   * Place latérale (D064): à gauche ou à droite de la pastille, sur sa ligne, au lieu d'au-dessus
   * ou en dessous. Elle va de 8 px du bord de la bande à `reach` px de la ligne médiane.
   */
  side?: "left" | "right";
  /** Distance, en px, de la ligne médiane de la bande au bord intérieur d'une place latérale */
  reach?: number;
  /** Milieu horizontal d'une place latérale, en largeur de jour */
  x?: number;
}

/** Largeur d'une bande libre et de sa pastille affichée, mesurées à l'écran (FreeBand), en px. */
export interface PillSize {
  /** Largeur de la bande, donc de la zone des dinos du jour */
  room: number;
  /** Largeur de la pastille affichée, 0 quand sa bande ne peut pas la porter */
  pill: number;
}

/** Mesure de chaque pastille, par clé de pastille (`pillKey`). */
export type PillSizes = ReadonlyMap<string, PillSize>;

const NO_SIZES: PillSizes = new Map();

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

/**
 * Taille maximale d'un dino de place, en px: 140 en vue jour, 96 dans les colonnes étroites de la
 * vue semaine (`max` de `DinoSpots`).
 */
export const SPOT_MAX = { day: 140, week: 96 } as const;

/**
 * Taille du plus petit dino d'une paire, en px: celle qu'a le dino d'une place de
 * `PAIR_SPOT_HEIGHT`, soit 80 % de sa hauteur. Une paire latérale plus petite n'est pas posée.
 */
const PAIR_DINO_SIZE = 0.8 * PAIR_SPOT_HEIGHT;

/**
 * Taille du dino d'une place de `width` x `height` px: la règle de `dino-place` (src/index.css),
 * 80 % de la hauteur et 60 % de la largeur, plafonnée par `max`, jamais sous 12 px tant que la
 * place a 12 px de côté, et rien en dessous (0).
 */
export function spotDinoSize(width: number, height: number, max: number): number {
  if (height < MIN_SPOT_HEIGHT || width < MIN_SPOT_HEIGHT) return 0;
  const grown = (side: number, share: number) =>
    Math.max(share * side, Math.min(side, MIN_SPOT_HEIGHT));
  return Math.min(grown(height, 0.8), grown(width, 0.6), max);
}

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
 * dessous de l'étiquette horaire, quand chacune fait 24 px au moins, D060, ou à gauche et à
 * droite de la pastille quand ses dinos y sont plus grands, D064); là où une seule
 * l'est, une place dans sa colonne. Les places plus basses que `MIN_SPOT_HEIGHT` ne comptent pas.
 * Seules les heures des cours et l'échelle comptent, sauf pour comparer les deux dispositions
 * d'une bande: `sizes` donne alors la largeur mesurée de sa bande et de sa pastille (sans
 * mesure, la disposition verticale seule); la largeur borne sinon le dino en CSS.
 * Filtre de classe actif (D048): une seule colonne sur toute la largeur, sans bande libre.
 */
export function dinoSpots(
  courses: readonly Course[],
  date: string,
  pxPerMinute: number,
  axis: Axis,
  week = false,
  filter: ClassFilter = null,
  sizes: PillSizes = NO_SIZES,
): DinoSpot[] {
  const height = axisHeight(pxPerMinute, axis);
  const max = week ? SPOT_MAX.week : SPOT_MAX.day;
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
    .map((band) => {
      const center = pillMiddle(band);
      const taken: Interval = [center - PILL_HALF - CLEARANCE, center + PILL_HALF + CLEARANCE];
      return { key: pillKey(date, axis, band.slot.from), center, taken };
    });

  const spots: DinoSpot[] = [];
  // Place posée à ces bords, déjà arrondis ou non, avec sa clé: celle de la carte qui la précède.
  const push = (top: number, size: number, column: SpotColumn, extra?: Partial<DinoSpot>) => {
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
    const spot = { key: twins ? `${base}#${twins}` : base, top, height: size, column, ...extra };
    spots.push(spot);
    return spot;
  };
  // Bords au pixel entier, à l'intérieur de la place.
  const add = ([from, to]: Interval, column: SpotColumn): DinoSpot | null => {
    const top = Math.ceil(from);
    const size = Math.floor(to) - top;
    return size < MIN_SPOT_HEIGHT ? null : push(top, size, column);
  };
  /** Relie deux places d'une même bande. */
  const pair = (first: DinoSpot, second: DinoSpot) => {
    first.with = second.key;
    second.with = first.key;
  };
  for (const both of common) {
    const pill = pills.find(({ center }) => center > both[0] && center < both[1]);
    const parts = subtract([both], pill ? [pill.taken] : []);
    // Une place par intervalle commun; à égalité, celle du bas, sous la pastille.
    const largest = parts.reduce<Interval | null>(
      (best, part) => (best && size(best) > size(part) ? best : part),
      null,
    );
    // Une pastille au milieu, de la place de part et d'autre: deux dinos autour de l'étiquette
    // (D060), au-dessus et en dessous, ou à ses côtés (D064) quand les dinos y sont plus grands.
    const other = parts.length === 2 ? parts.find((part) => part !== largest) : undefined;
    const measured = pill && sizes.get(pill.key);
    const width = measured ? measured.room : Infinity;
    const vertical =
      largest && other && whole(other) >= PAIR_SPOT_HEIGHT && whole(largest) >= PAIR_SPOT_HEIGHT
        ? Math.min(spotDinoSize(width, whole(largest), max), spotDinoSize(width, whole(other), max))
        : 0;
    const lateral = pill && measured ? sidePair(pill.center, both, measured, max) : null;
    const lateralSize = lateral && lateral.size >= PAIR_DINO_SIZE ? lateral.size : 0;
    // Une paire verticale viable l'emporte sur la place seule (D060), la latérale ne l'emporte
    // sur elle que si ses dinos sont plus grands; entre deux paires, la plus grande, la
    // verticale à égalité.
    const alone = largest ? spotDinoSize(width, whole(largest), max) : 0;
    const sideWins = lateralSize > Math.max(vertical, vertical > 0 ? 0 : alone);
    if (lateral && sideWins) {
      const { top, height, edge } = lateral;
      const left = push(top, height, "both", { side: "left", reach: edge, x: lateral.x });
      const right = push(top, height, "both", { side: "right", reach: edge, x: 1 - lateral.x });
      pair(left, right);
      continue;
    }
    if (!largest) continue;
    // La plus grande garde sa clé d'avant, l'autre prend celle d'un jumeau.
    const first = add(largest, "both");
    if (first && other && vertical > 0) {
      const second = add(other, "both");
      if (second) pair(first, second);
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

/**
 * Places à gauche et à droite d'une pastille centrée en `center`, dans l'intervalle libre
 * `free` de la bande: la hauteur de l'intervalle autour du centre de la pastille, la largeur
 * entre 8 px du bord de la bande et 8 px de la pastille. Les deux dinos ont la même taille.
 */
function sidePair(center: number, free: Interval, { room, pill }: PillSize, max: number) {
  if (pill <= 0) return null;
  // Du centre de la bande au bord de la pastille, plus l'air de 8 px autour d'elle.
  const edge = Math.ceil(pill / 2) + CLEARANCE;
  const half = Math.floor(Math.min(center - free[0], free[1] - center));
  const wide = room / 2 - edge - CLEARANCE;
  const dino = spotDinoSize(wide, 2 * half, max);
  if (dino <= 0) return null;
  return {
    top: center - half,
    height: 2 * half,
    edge,
    size: dino,
    x: (CLEARANCE + room / 2 - edge) / 2 / room,
  };
}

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
  sizes: PillSizes = NO_SIZES,
): DaySlots {
  const height = axisHeight(pxPerMinute, axis);
  const pills = (filter === null ? freeBands(courses, date, pxPerMinute, axis, week) : [])
    .filter((band) => band.dino)
    .map((band) => ({
      key: pillKey(date, axis, band.slot.from),
      x: 0.5,
      y: pillMiddle(band) / height,
    }));
  const spots = dinoSpots(courses, date, pxPerMinute, axis, week, filter, sizes).map((spot) => ({
    key: spot.key,
    x: spot.x ?? SPOT_X[spot.column],
    y: (spot.top + spot.height / 2) / height,
    ...(spot.with === undefined ? {} : { with: spot.with }),
    ...(spot.side === undefined ? {} : { late: true }),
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
