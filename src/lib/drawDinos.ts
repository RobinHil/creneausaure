// Tirage des dinos (D007): chaque emplacement d'un écran reçoit une des sept espèces,
// sans doublon tant que l'écran en a sept ou moins.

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

/** Les n premiers dinos du tirage; deux appels donnent le même préfixe. */
export type DinoDraw = (n: number) => readonly Species[];

/** Les sept espèces dans un ordre aléatoire (Fisher-Yates). */
function shuffled(random: Random): Species[] {
  const order = [...SPECIES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/**
 * Tirage d'une ouverture de page, prolongé à la demande par tours de sept espèces
 * mélangées: n dinos sont tous différents pour n au plus 7, et une espèce revient
 * au plus ceil(n/7) fois au-delà.
 */
export function dinoDraw(random: Random = Math.random): DinoDraw {
  const drawn: Species[] = [];
  return (n) => {
    while (drawn.length < n) drawn.push(...shuffled(random));
    return drawn.slice(0, n);
  };
}

/** n dinos tirés d'un coup. */
export function drawDinos(n: number, random: Random = Math.random): readonly Species[] {
  return dinoDraw(random)(n);
}

/** Emplacements visibles d'un écran. */
export interface ScreenSlots {
  /** Dino d'en-tête, sous 64rem seulement (au-delà, le logo en tient lieu) */
  header: boolean;
  /** Bandeau des données périmées, fixé à l'ouverture de la page */
  stale: boolean;
  /** Têtes de colonnes Cyber et Dev de la vue jour */
  columns: boolean;
  /** Nombre de pastilles de créneaux libres, par jour affiché */
  pills: readonly number[];
  /** Marqueur de l'heure de la vue jour */
  now: boolean;
  /** Grand dino de l'état vide, jour sans cours en vue jour */
  empty: boolean;
  /** Panneau de détail ouvert */
  detail: boolean;
}

export interface ScreenDinos {
  header?: Species;
  stale?: Species;
  columns?: readonly [Species, Species];
  /** Un dino par pastille, par jour affiché */
  pills: Species[][];
  now?: Species;
  empty?: Species;
  detail?: Species;
}

/**
 * Pose le préfixe du tirage sur les emplacements visibles, dans un ordre fixe:
 * en-tête, bandeau des données périmées et colonnes d'abord, puis les pastilles, le marqueur de l'heure, l'état
 * vide et le détail. Changer de jour ou ouvrir le détail ne touche donc pas aux dinos déjà
 * posés, et l'écran entier garde les garanties du tirage.
 */
export function placeDinos(draw: DinoDraw, slots: ScreenSlots): ScreenDinos {
  const fixed = (slots.header ? 1 : 0) + (slots.stale ? 1 : 0) + (slots.columns ? 2 : 0);
  const pills = slots.pills.reduce((sum, count) => sum + count, 0);
  const optional = [slots.now, slots.empty, slots.detail].filter(Boolean).length;
  const drawn = draw(fixed + pills + optional);
  let index = 0;
  const next = () => drawn[index++]!;
  const placed: ScreenDinos = { pills: [] };
  if (slots.header) placed.header = next();
  if (slots.stale) placed.stale = next();
  if (slots.columns) placed.columns = [next(), next()];
  placed.pills = slots.pills.map((count) => Array.from({ length: count }, next));
  if (slots.now) placed.now = next();
  if (slots.empty) placed.empty = next();
  if (slots.detail) placed.detail = next();
  return placed;
}
