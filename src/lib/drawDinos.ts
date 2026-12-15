// Tirage des dinos (D007, D049): chaque emplacement d'un écran reçoit une des sept espèces,
// sans doublon tant que l'écran en a sept ou moins, et toutes les sept servent au-delà.
// Chaque emplacement regarde aussi à gauche ou à droite, d'après une graine tirée par ouverture (D050).

/** Les six dinos de la fin des haricots et le Créneausaure du logo. */
export const SPECIES = [
  "creneausaure",
  "trex",
  "triceratops",
  "stegosaurus",
  "brachiosaurus",
  "pterodactyl",
  "eggBaby",
] as const;

export type Species = (typeof SPECIES)[number];

/** Aléa dans [0, 1), injectable pour les tests. */
export type Random = () => number;

/** Ordre de préférence des sept espèces, tiré à l'ouverture de la page. */
export type DinoDraw = readonly Species[];

/** Aléa reproductible tiré d'une graine (mulberry32), pour varier le tirage d'un écran. */
export function seededRandom(seed: FacingSeed): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les sept espèces dans un ordre aléatoire (Fisher-Yates), tiré une fois par ouverture. */
export function dinoDraw(random: Random = Math.random): DinoDraw {
  const order = [...SPECIES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Graine du sens des dinos, un entier de 32 bits tiré une fois par ouverture de la page. */
export type FacingSeed = number;

export function facingSeed(random: Random = Math.random): FacingSeed {
  return Math.floor(random() * 2 ** 32);
}

/**
 * Vrai si le dino de l'emplacement `slot` est retourné (miroir horizontal): un bit mélangé de
 * la graine et de la clé, donc le même tant que la page reste ouverte, quel que soit le nombre
 * de fois que le dino est remonté, et indépendant d'un emplacement à l'autre.
 */
export function isMirrored(seed: FacingSeed, slot: string): boolean {
  return (mix(seed, slot) & 1) === 1;
}

/** Entier de 32 bits mélangé de la graine et d'une clé: FNV-1a de la clé, puis mélange final de MurmurHash3. */
function mix(seed: FacingSeed, key: string): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Graine du tirage de l'axe pour un écran: celle de l'ouverture, mêlée à ce que l'écran montre. */
export function screenSeed(seed: FacingSeed, screen: string): FacingSeed {
  return mix(seed ^ 0x2545f491, screen);
}

/**
 * Position d'un emplacement: `x` en largeurs de jour depuis le bord gauche du premier jour
 * affiché, `y` en hauteurs d'axe depuis son haut (négatif au-dessus). Le détail, par-dessus la
 * page, n'en a pas: il est loin de tout.
 */
export interface Place {
  x: number;
  y: number;
}

/** Positions approchées des emplacements hors de l'axe, autour d'un jour de la vue jour. */
const FIXED = {
  header: { x: 0.9, y: -0.35 },
  stale: { x: 0.1, y: -0.15 },
  margins: [
    { x: -0.4, y: 0.85 },
    { x: 1.4, y: 0.15 },
  ],
  columns: [
    { x: 0.25, y: -0.05 },
    { x: 0.75, y: -0.05 },
  ],
  // Tête du jour en vue jour, dans l'en-tête, au-dessus des têtes de colonnes.
  head: { x: 0.5, y: -0.25 },
  // Marqueur de l'heure: à mi-hauteur quelle que soit l'heure, son dino garde son espèce.
  now: { x: -0.05, y: 0.5 },
  empty: { x: 0.5, y: 0.5 },
} as const;

/**
 * Hauteur de l'axe en largeurs de jour quand l'écran ne l'a pas dit (`ScreenSlots.aspect`):
 * environ deux sur mobile. Les distances se comptent en largeurs de jour.
 */
const AXIS_ASPECT = 2;

/** Distance prêtée entre deux emplacements dont l'un n'a pas de position, en largeurs de jour. */
const FAR = 3;

function distance(a: Place | null, b: Place | null, aspect: number): number {
  if (!a || !b) return FAR;
  return Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
}

/**
 * Espèce de chaque emplacement, dans l'ordre: une espèce encore absente de l'écran, dans
 * l'ordre tiré; sinon celle dont le plus proche dino est le plus loin, à égalité la moins
 * posée puis la moins récente. Sept emplacements ou moins n'ont donc aucun doublon, toutes
 * les espèces servent au-delà, et un doublon se pose loin de son jumeau.
 *
 * Les emplacements de chaque plage de `refine` (début inclus, fin exclue, dans l'ordre) sont
 * ensuite revus par échanges d'espèces deux à deux. Les emplacements d'avant une plage ne
 * bougent jamais, ceux d'après se posent ensuite: en ajouter à la fin ne change pas les précédents.
 * Les premiers emplacements, autant que d'espèces dans `locked`, gardent celles-ci et comptent
 * pour les suivants sans jamais être échangés (les plages de `refine` commencent après eux).
 */
export function assignSpecies(
  draw: DinoDraw,
  places: readonly (Place | null)[],
  refine: readonly [number, number] | readonly (readonly [number, number])[] = [0, 0],
  aspect = AXIS_ASPECT,
  locked: readonly Species[] = [],
): Species[] {
  const ranges = (typeof refine[0] === "number" ? [refine] : refine) as readonly (readonly [
    number,
    number,
  ])[];
  const species: Species[] = [...locked];
  const between = places.map((a) => places.map((b) => distance(a, b, aspect)));
  /** Plus proche dino de l'espèce `kind` parmi les `upTo` premiers, `index` exclu. */
  const nearest = (index: number, kind: Species, upTo: number) => {
    let near = Infinity;
    for (let other = 0; other < upTo; other++) {
      if (other !== index && species[other] === kind)
        near = Math.min(near, between[index]![other]!);
    }
    return near;
  };
  const add = (index: number) => {
    let best: { kind: Species; score: readonly number[] } | null = null;
    for (const [rank, kind] of draw.entries()) {
      const same = species.flatMap((s, other) => (s === kind ? [other] : []));
      // Plus grand d'abord: distance au plus proche jumeau, puis rareté, ancienneté, rang tiré.
      const score = [nearest(index, kind, index), -same.length, -(same.at(-1) ?? -1), -rank];
      if (!best || isGreater(score, best.score)) best = { kind, score };
    }
    species.push(best!.kind);
  };
  // Échanges d'espèces entre deux places de [from, to), qui gardent le compte de chaque espèce:
  // retenus s'ils éloignent les deux places de leurs jumeaux sans rapprocher les plus proches.
  const swap = (from: number, to: number) => {
    /** Distance de chaque place au plus proche de ses jumeaux, tenue à jour aux échanges. */
    const near: number[] = [];
    const measure = () => {
      for (let index = from; index < to; index++) near[index] = nearest(index, species[index]!, to);
    };
    const closest = () => Math.min(...near.slice(from, to));
    measure();
    let worst = closest();
    for (let pass = 0, moved = true; moved && pass < 6; pass++) {
      moved = false;
      for (let i = from; i < to; i++) {
        for (let j = i + 1; j < to; j++) {
          if (species[i] === species[j]) continue;
          const before = Math.min(near[i]!, near[j]!);
          // Deux places sans jumeau proche n'ont rien à gagner à changer d'espèce.
          if (before === Infinity) continue;
          [species[i], species[j]] = [species[j]!, species[i]!];
          const afterI = nearest(i, species[i]!, to);
          const after = afterI > before ? Math.min(afterI, nearest(j, species[j]!, to)) : 0;
          if (after > before) {
            const saved = near.slice();
            measure();
            if (closest() >= worst) {
              worst = closest();
              moved = true;
              continue;
            }
            near.splice(0, near.length, ...saved);
          }
          [species[i], species[j]] = [species[j]!, species[i]!];
        }
      }
      // Une place la plus proche de son jumeau passe à une espèce moins posée que la sienne si
      // le plus proche couple de l'écran s'éloigne: le compte de chaque espèce reste équilibré.
      for (let i = from; i < to; i++) {
        if (near[i] !== worst) continue;
        const old = species[i]!;
        const count = (kind: Species) => species.slice(0, to).filter((s) => s === kind).length;
        for (const kind of draw) {
          if (count(kind) + 1 >= count(old)) continue;
          species[i] = kind;
          const saved = near.slice();
          measure();
          if (closest() > worst) {
            worst = closest();
            moved = true;
            break;
          }
          near.splice(0, near.length, ...saved);
          species[i] = old;
        }
      }
    }
  };
  for (const [from, to] of ranges) {
    while (species.length < to) add(species.length);
    swap(from, to);
  }
  while (species.length < places.length) add(species.length);
  return species;
}

function isGreater(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! > b[i]!;
  }
  return false;
}

/**
 * Part du meilleur écart entre jumeaux que le tirage au hasard garde au moins (D057). 1 redonnerait
 * toujours le meilleur placement; plus bas, plus de placements se valent et le hasard a du jeu.
 */
export const SCATTER_SHARE = 0.8;

/**
 * Au-delà de ce nombre de dinos, le placement est tiré au hasard (D057). En deçà, l'écart des
 * jumeaux reste le plus grand possible: peu de dinos, des positions approchées moins sûres.
 */
const SCATTER_FROM = 30;

/** Reprises du tirage au hasard quand une place ne trouve pas d'espèce assez loin de ses jumeaux. */
const SCATTER_REPAIRS = 400;

/**
 * Espèces des emplacements `[from, to)` tirées au hasard parmi les affectations dont chaque jumeau
 * est à `floor` au moins de son plus proche jumeau (D057), au lieu de la seule meilleure. Les
 * emplacements d'avant `from` gardent `species` (verrouillés). Les places passent dans un ordre
 * mêlé; chacune prend, au hasard, une espèce encore absente de l'écran tant qu'il y en a (sept
 * emplacements ou moins n'ont aucun doublon, toutes les espèces servent au-delà), sinon une
 * espèce dont le jumeau le plus proche est à `floor` au moins. Les places restées sans espèce
 * assez loin sont reprises une à une (conflits minimaux). Rend `null` si le plancher résiste:
 * l'appelant garde alors le meilleur placement.
 */
export function scatterSpecies(
  places: readonly (Place | null)[],
  species: readonly Species[],
  from: number,
  to: number,
  floor: number,
  aspect: number,
  random: Random,
): Species[] | null {
  const out = species.slice(0, to);
  const between = places
    .slice(0, to)
    .map((a) => places.slice(0, to).map((b) => distance(a, b, aspect)));
  /** Places de [0, to) dont l'espèce est `kind`, hors `index`, à moins de `floor` de lui. */
  const clashes = (index: number, kind: Species) => {
    let n = 0;
    for (let other = 0; other < to; other++) {
      if (other !== index && out[other] === kind && between[index]![other]! < floor) n++;
    }
    return n;
  };
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
  const order = Array.from({ length: to - from }, (_, i) => from + i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const placed = new Set(Array.from({ length: from }, (_, i) => i));
  for (const index of order) {
    const used = new Set([...placed].map((other) => out[other]!));
    const absent = SPECIES.filter((kind) => !used.has(kind));
    let options: readonly Species[] = absent;
    if (options.length === 0) {
      const far = (kind: Species) => {
        let near = Infinity;
        for (const other of placed) {
          if (out[other] === kind) near = Math.min(near, between[index]![other]!);
        }
        return near;
      };
      options = SPECIES.filter((kind) => far(kind) >= floor);
      if (options.length === 0) {
        const best = Math.max(...SPECIES.map(far));
        options = SPECIES.filter((kind) => far(kind) === best);
      }
    }
    out[index] = pick(options);
    placed.add(index);
  }
  // Conflits minimaux: une place trop près d'un jumeau prend l'espèce qui en a le moins près
  // d'elle (au hasard à égalité), sans retirer la dernière place d'une espèce de l'écran.
  const count = (kind: Species) => out.filter((s) => s === kind).length;
  for (let step = 0; step < SCATTER_REPAIRS; step++) {
    const bad = order.filter((index) => clashes(index, out[index]!) > 0);
    if (bad.length === 0) return out;
    const index = pick(bad);
    const old = out[index]!;
    if (count(old) === 1 && to >= SPECIES.length) continue;
    const least = Math.min(
      ...SPECIES.filter((kind) => kind !== old).map((kind) => clashes(index, kind)),
    );
    out[index] = pick(SPECIES.filter((kind) => kind !== old && clashes(index, kind) === least));
  }
  return order.every((index) => clashes(index, out[index]!) === 0) ? out : null;
}

/** Écart entre jumeaux du meilleur placement `species` pour les places de `[from, to)`. */
function bestGap(
  places: readonly (Place | null)[],
  species: readonly Species[],
  from: number,
  to: number,
  aspect: number,
): number {
  let gap = Infinity;
  for (let i = from; i < to; i++) {
    for (let j = 0; j < to; j++) {
      if (j !== i && species[i] === species[j])
        gap = Math.min(gap, distance(places[i]!, places[j]!, aspect));
    }
  }
  return gap;
}

/**
 * Deux places d'une même bande portent deux espèces différentes (D060): aussi proches l'une de
 * l'autre, elles se ressembleraient sinon dès que l'écran a plus de sept dinos. Le tirage les
 * éloigne déjà de leurs jumeaux; quand il a tout de même posé la même espèce sur les deux,
 * la seconde (une nouvelle place plutôt qu'une mémorisée, les `locked` premières) prend l'espèce
 * qui a le plus loin son plus proche jumeau, comme `assignSpecies`. Modifie `species`.
 */
export function separatePairs(
  species: Species[],
  places: readonly (Place | null)[],
  keys: readonly string[],
  apart: readonly (string | undefined)[],
  locked: number,
  draw: DinoDraw,
  aspect = AXIS_ASPECT,
): void {
  for (let i = 0; i < species.length; i++) {
    const j = apart[i] === undefined ? -1 : keys.indexOf(apart[i]!);
    if (j === -1 || species[i] !== species[j]) continue;
    // L'une des deux est nouvelle quand elle ne fait pas partie des `locked`; sinon la seconde.
    const change = i >= locked ? i : j;
    const other = change === i ? j : i;
    let best: { kind: Species; score: readonly number[] } | null = null;
    for (const [rank, kind] of draw.entries()) {
      if (kind === species[other]) continue;
      let near = Infinity;
      let same = 0;
      species.forEach((s, k) => {
        if (k === change || s !== kind) return;
        same++;
        near = Math.min(near, distance(places[change]!, places[k]!, aspect));
      });
      const score = [near, -same, -rank];
      if (!best || isGreater(score, best.score)) best = { kind, score };
    }
    if (best) species[change] = best.kind;
  }
}

/** n dinos tirés d'un coup, hors de l'axe. */
export function drawDinos(n: number, random: Random = Math.random): readonly Species[] {
  return assignSpecies(
    dinoDraw(random),
    Array.from({ length: n }, () => null),
  );
}

/** Emplacements de l'axe d'un jour affiché, positions dans ce jour (x de 0 à 1). */
export interface DaySlots {
  /** Pastilles de créneaux libres qui portent un dino, par clé de pastille */
  pills: readonly (Place & { key: string })[];
  /**
   * Places libres de l'axe (src/lib/dinoSpots.ts), par clé de place; `with` nomme l'autre place
   * de la même bande, qui ne porte jamais la même espèce (D060). `late` marque une place
   * latérale (D065): tirée après toutes les autres, sans les déplacer, et laissée sans dino si
   * aucune espèce ne la tient à distance de ses jumeaux.
   */
  spots: readonly (Place & { key: string; with?: string; late?: boolean })[];
  /** Cartes de cours qui ont la place d'un dino (src/lib/cardRoom.ts), par clé de carte */
  cards: readonly (Place & { key: string })[];
}

/** Emplacements visibles d'un écran. */
export interface ScreenSlots {
  /** Dino d'en-tête, sous 64rem seulement (au-delà, le logo en tient lieu) */
  header: boolean;
  /** Bandeau des données périmées, fixé à l'ouverture de la page */
  stale: boolean;
  /** Marges gauche et droite de la vue jour, à partir de 64rem */
  margins: boolean;
  /** Têtes de colonnes Cyber et Dev de la vue jour */
  columns: boolean;
  /**
   * Jours affichés dont la tête porte un dino devant son nom (date civile de Paris, dans
   * l'ordre d'affichage): le titre de l'en-tête en vue jour, la tête de chaque jour en vue semaine
   */
  heads?: readonly string[];
  /** Têtes de classes de chaque jour de la vue semaine: un dino par classe, quel que soit le filtre */
  classHeads?: boolean;
  /** Emplacements de l'axe, par jour affiché */
  days: readonly DaySlots[];
  /** Hauteur de l'axe en largeurs de jour, arrondie au demi: elle règle les distances entre dinos */
  aspect?: number;
  /**
   * Diagonale de l'écran en largeurs de jour: le plancher des jumeaux (un huitième jusqu'à
   * trente dinos, un seizième au-delà, D049) que les places latérales (`late`) respectent
   * ou n'ont pas de dino (D065). Sans elle, aucune place latérale n'est écartée.
   */
  diagonal?: number;
  /** Marqueur de l'heure de la vue jour */
  now: boolean;
  /** Grand dino de l'état vide, jour sans cours en vue jour */
  empty: boolean;
  /** Panneau de détail ouvert: dino de la pastille de classe et dino de la place laissée */
  detail: boolean;
}

/**
 * Emplacements que le réglage Dino+ retire (D062), par le préfixe de leur `slot`: marges, places
 * libres de l'axe et marqueur de l'heure. Restent toujours: dino d'en-tête, bandeau des
 * données périmées, état vide, têtes du calendrier (nom du jour et boutons de classe, D063),
 * détail (pastille de classe et place qu'il laisse, D066), dinos des cartes de cours et des
 * pastilles horaires des créneaux libres.
 */
const PLUS_SLOT = /^(margin-|spot:|now$)/;

/** Vrai si le dino de l'emplacement `slot` n'est affiché que quand Dino+ est activé. */
export function isPlusSlot(slot: string | undefined): boolean {
  return slot !== undefined && PLUS_SLOT.test(slot);
}

/** Les emplacements de `slots` que Dino+ désactivé garde: ni marge, place libre ni marqueur. */
export function withoutPlus(slots: ScreenSlots): ScreenSlots {
  return {
    header: slots.header,
    stale: slots.stale,
    margins: false,
    columns: slots.columns,
    heads: slots.heads,
    classHeads: slots.classHeads,
    days: slots.days.map((day) => ({ ...day, spots: [] })),
    aspect: slots.aspect,
    diagonal: slots.diagonal,
    now: false,
    empty: slots.empty,
    detail: slots.detail,
  };
}

export interface ScreenDinos {
  header?: Species;
  stale?: Species;
  margins?: readonly [Species, Species];
  /** Un dino par tête de colonne, rien pour la tête que le filtre de classe cache */
  columns?: readonly [Species?, Species?];
  /** Un dino par tête de jour (`ScreenSlots.heads`), dans l'ordre des jours */
  heads?: readonly Species[];
  /** Deux dinos par jour de la vue semaine, un par tête de classe (Cyber puis Dev) */
  classHeads?: readonly (readonly [Species, Species])[];
  /** Un dino par pastille, par jour affiché */
  pills: Species[][];
  /** Un dino par place libre de l'axe, par jour affiché */
  spots: Species[][];
  /** Un dino par carte de cours qui a la place d'en porter un, par clé de carte */
  cards: Record<string, Species>;
  now?: Species;
  empty?: Species;
  detail?: Species;
  /** Dino de la place que le détail laisse libre */
  detailRoom?: Species;
  /** Espèce de chaque emplacement posé, par clé d'emplacement: la mémoire de `placeDinos` */
  assigned: ReadonlyMap<string, Species>;
  /** Places latérales laissées sans dino (D065), retenues avec `assigned` pour qu'elles le restent */
  dropped: ReadonlySet<string>;
}

/** Emplacement à pourvoir: sa clé, sa position approchée et où écrire son espèce. */
interface Entry {
  key: string;
  place: Place | null;
  /** 0: fixe, 1: axe (revu d'un bloc), 2: détail */
  group: 0 | 1 | 2;
  set: (species: Species) => void;
  /** Clé de l'emplacement qui ne doit pas avoir son espèce (les deux places d'une bande) */
  apart?: string;
  /** Place latérale: tirée après les autres, et sans dino si le plancher des jumeaux résiste */
  late?: boolean;
}

/** Marge prise sur le plancher des jumeaux: les positions approchées des cartes lui retirent du jeu. */
const FLOOR_MARGIN = 1.3;

/**
 * Plancher de l'écart entre deux jumeaux, en largeurs de jour (D049): un huitième de la diagonale
 * de l'écran jusqu'à trente dinos, un seizième au-delà, avec la marge de `FLOOR_MARGIN`. Rien
 * (0) quand l'écran n'a pas dit sa diagonale.
 */
export function twinFloor(diagonal: number | undefined, dinos: number): number {
  return diagonal === undefined ? 0 : (FLOOR_MARGIN * diagonal) / (dinos > 30 ? 16 : 8);
}

/**
 * Pose les places latérales des bandes (D065) une fois tout le reste posé, sans rien déplacer:
 * chacune prend l'espèce dont le plus proche jumeau est le plus loin (une espèce absente de
 * l'écran d'abord), jamais celle de l'autre place de sa bande ni celles du détail, et seulement
 * si ce jumeau est au-delà du plancher (`twinFloor`); sinon elle reste sans dino, la bande n'en
 * porte qu'un plutôt que d'enfreindre le plancher. Les places de `skipped`, laissées sans dino
 * par un tirage précédent du même écran, le restent.
 */
function placeLate(
  late: readonly Entry[],
  skipped: ReadonlySet<string>,
  ordered: readonly Entry[],
  drawn: readonly Species[],
  assigned: Map<string, Species>,
  slots: ScreenSlots,
  draw: DinoDraw,
  aspect: number,
  placed: ScreenDinos,
): void {
  if (late.length === 0) return;
  const seen = ordered.map((entry, i) => ({ place: entry.place, kind: drawn[i]! }));
  const floor = twinFloor(slots.diagonal, ordered.length);
  const detail = new Set([placed.detail, placed.detailRoom].filter((kind) => kind !== undefined));
  const dropped = new Set<string>();
  placed.dropped = dropped;
  for (const entry of late) {
    // Une place laissée sans dino le reste tant que l'écran dure (D055): rien n'apparaît d'un coup.
    if (skipped.has(entry.key)) {
      dropped.add(entry.key);
      continue;
    }
    const partner = entry.apart === undefined ? undefined : assigned.get(entry.apart);
    let best: { kind: Species; score: readonly number[] } | null = null;
    for (const [rank, kind] of draw.entries()) {
      if (kind === partner || detail.has(kind)) continue;
      const same = seen.filter((other) => other.kind === kind);
      const near = Math.min(Infinity, ...same.map((o) => distance(entry.place, o.place, aspect)));
      if (near < floor) continue;
      const score = [near, -same.length, -rank];
      if (!best || isGreater(score, best.score)) best = { kind, score };
    }
    if (!best) {
      dropped.add(entry.key);
      continue;
    }
    seen.push({ place: entry.place, kind: best.kind });
    entry.set(best.kind);
    assigned.set(entry.key, best.kind);
  }
}

/**
 * Pose les espèces sur les emplacements visibles (assignSpecies), dans un ordre fixe:
 * en-tête, bandeau des données périmées, marges et colonnes d'abord, puis, jour par jour,
 * les pastilles et les places libres de l'axe, le marqueur de l'heure et l'état vide, puis les
 * cartes de cours, dont la place ne se connaît qu'une fois mesurée, enfin le détail. Tout ce qui
 * se pose sur l'axe, cartes comprises, est revu d'un bloc; ni l'en-tête, le bandeau, les marges
 * et les colonnes d'avant, ni le détail d'après ne bougent, et ouvrir le détail ne touche à rien.
 *
 * `known` garde l'espèce déjà posée de chaque emplacement par sa clé (`ScreenDinos.assigned` du
 * tirage précédent): ces emplacements la gardent, quels que soient ceux qui apparaissent ou
 * disparaissent autour, et ne comptent que s'ils sont affichés. Seuls les nouveaux sont tirés,
 * après eux, dans le même ordre et avec la même règle des doublons (D055).
 */
export function placeDinos(
  draw: DinoDraw,
  slots: ScreenSlots,
  known: ReadonlyMap<string, Species> = new Map(),
  variation?: FacingSeed,
  skipped: ReadonlySet<string> = new Set(),
): ScreenDinos {
  const placed: ScreenDinos = {
    pills: [],
    spots: [],
    cards: {},
    assigned: new Map(),
    dropped: new Set(),
  };
  const entries: Entry[] = [];
  const margins: Species[] = [];
  const add = (
    key: string,
    place: Place | null,
    group: Entry["group"],
    set: Entry["set"],
    apart?: string,
    late?: boolean,
  ) => entries.push({ key, place, group, set, apart, late });
  if (slots.header) add("header", FIXED.header, 0, (s) => (placed.header = s));
  if (slots.stale) add("stale", FIXED.stale, 0, (s) => (placed.stale = s));
  if (slots.margins) {
    FIXED.margins.forEach((place, side) =>
      add(`margin-${side}`, place, 0, (s) => (margins[side] = s)),
    );
  }
  if (slots.columns) {
    const columns: [Species?, Species?] = [];
    placed.columns = columns;
    for (const rank of [0, 1] as const) {
      add(`column-${rank}`, FIXED.columns[rank], 0, (s) => (columns[rank] = s));
    }
  }
  // Têtes de jours et de classes, jour par jour: les trois dinos d'un jour se suivent, donc
  // prennent trois espèces différentes tant qu'il en reste d'absentes de l'écran.
  if (slots.heads) {
    const heads: Species[] = [];
    const classHeads: [Species, Species][] = [];
    placed.heads = heads;
    if (slots.classHeads) placed.classHeads = classHeads;
    slots.heads.forEach((date, x) => {
      // Vue jour: le titre est au centre de l'en-tête; vue semaine: au bord gauche du jour.
      const own = slots.classHeads ? { x: x + 0.1, y: -0.1 } : FIXED.head;
      add(`head:${date}`, own, 0, (s) => (heads[x] = s));
      if (!slots.classHeads) return;
      const pair: [Species, Species] = [] as unknown as [Species, Species];
      classHeads[x] = pair;
      for (const rank of [0, 1] as const) {
        const at = { x: x + 0.15 + 0.5 * rank, y: -0.04 };
        add(`class:${date}:${rank}`, at, 0, (s) => (pair[rank] = s));
      }
    });
  }
  for (const day of slots.days) {
    const pills: Species[] = [];
    const spots: Species[] = [];
    placed.pills.push(pills);
    placed.spots.push(spots);
    const x = placed.pills.length - 1;
    day.pills.forEach((p, i) => add(p.key, { x: x + p.x, y: p.y }, 1, (s) => (pills[i] = s)));
    day.spots.forEach((p, i) =>
      add(p.key, { x: x + p.x, y: p.y }, 1, (s) => (spots[i] = s), p.with, p.late),
    );
  }
  if (slots.now) add("now", FIXED.now, 1, (s) => (placed.now = s));
  if (slots.empty) add("empty", FIXED.empty, 1, (s) => (placed.empty = s));
  slots.days.forEach((day, x) => {
    for (const card of day.cards) {
      add(card.key, { x: x + card.x, y: card.y }, 1, (s) => (placed.cards[card.key] = s));
    }
  });
  // Le détail, à côté de la vue (panneau latéral) ou par-dessus (feuille), se pose en dernier
  // près de la marge droite: il évite les espèces des cartes voisines sans les déplacer.
  if (slots.detail) {
    const side = Math.max(1, slots.days.length) + 0.15;
    add("detail", { x: side, y: 0.05 }, 2, (s) => (placed.detail = s));
    add("detail-room", { x: side, y: 0.9 }, 2, (s) => (placed.detailRoom = s));
  }

  // Les emplacements connus passent d'abord, verrouillés; les nouveaux suivent dans l'ordre
  // d'origine. Les places de l'axe, le marqueur, l'état vide et les cartes nouveaux sont revus
  // ensemble: des cartes nombreuses rapprochent les jumeaux si on ne les mêle pas aux autres.
  // Le détail vient après, sans rien déplacer.
  // Les places latérales nouvelles (D065) ne se mêlent pas à ce tirage: il reste celui d'un écran
  // sans elles, et elles se posent à la fin, dans le plancher des jumeaux ou pas du tout.
  const late = entries.filter((entry) => entry.late && !known.has(entry.key));
  const main = entries.filter((entry) => !late.includes(entry));
  const kept = main.filter((entry) => known.has(entry.key));
  const fresh = main.filter((entry) => !known.has(entry.key));
  const count = (group: Entry["group"]) => fresh.filter((entry) => entry.group === group).length;
  const axisFrom = kept.length + count(0);
  const ordered = [...kept, ...fresh];
  const places = ordered.map((entry) => entry.place);
  const locked = kept.map((entry) => known.get(entry.key)!);
  // Les emplacements fixes (en-tête, bandeau, marges, colonnes) prennent l'ordre tiré à
  // l'ouverture: ils gardent leur espèce d'un écran à l'autre. L'axe en prend un autre par écran
  // (`variation`: graine de l'ouverture mêlée à l'écran), sinon la première place de chaque jour
  // recevrait toujours la même espèce, le lundi comme le jeudi (D056).
  const fixed = assignSpecies(draw, places.slice(0, axisFrom), [0, 0], slots.aspect, locked);
  const random = variation === undefined ? null : seededRandom(variation);
  const axisDraw = random ? dinoDraw(random) : draw;
  const axisTo = axisFrom + count(1);
  const aspect = slots.aspect ?? AXIS_ASPECT;
  let drawn = assignSpecies(axisDraw, places, [axisFrom, axisTo], slots.aspect, fixed);
  if (random && axisTo > axisFrom && places.length > SCATTER_FROM) {
    // D057: le meilleur placement ci-dessus fixe l'écart que le hasard doit garder en grande
    // partie; le placement tiré au hasard parmi ceux qui le respectent le remplace, détail compris.
    const gap = bestGap(places, drawn, axisFrom, axisTo, aspect);
    const scattered = scatterSpecies(
      places,
      drawn,
      axisFrom,
      axisTo,
      gap * SCATTER_SHARE,
      aspect,
      random,
    );
    if (scattered) {
      drawn = assignSpecies(axisDraw, places, [0, 0], slots.aspect, scattered);
    }
  }
  separatePairs(
    drawn,
    places,
    ordered.map((entry) => entry.key),
    ordered.map((entry) => entry.apart),
    kept.length,
    axisDraw,
    aspect,
  );
  const assigned = new Map<string, Species>();
  ordered.forEach((entry, i) => {
    entry.set(drawn[i]!);
    assigned.set(entry.key, drawn[i]!);
  });
  placeLate(late, skipped, ordered, drawn, assigned, slots, axisDraw, aspect, placed);
  placed.assigned = assigned;
  if (slots.margins) placed.margins = [margins[0]!, margins[1]!];
  return placed;
}
