// Disposition d'une carte de cours selon sa place mesurée: le titre d'abord, puis les
// horaires, puis la salle, qui s'efface la première (docs/DESIGN.md).
import { type RefObject, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

/** Tailles du titre en px: 13 en vue jour, 12 en vue semaine. */
const TITLE_SIZE = { day: 13, week: 12 } as const;
/** Interlignes en px: titre et horaires (11 px) à 1.2. */
const TITLE_LINE = { day: 15.6, week: 14.4 } as const;
const TIME_LINE = 13.2;
/** Taille des horaires quand la place le permet. */
const TIME_SIZE = 11;
/** Plus petite taille lisible, pour l'heure de début puis, en dernier recours, le titre. */
const SMALL_TEXT = 10;
/** Interligne de l'heure de début serrée, en 10 px: 9 px, ses chiffres sans jambage. */
const COMPACT_TIME_LINE = 9;
/** Écart vertical entre deux lignes de la carte (gap-0.5). */
const ROW_GAP = 2;
/** Pastille Examen sur sa propre ligne: 10 px à 1.2 et 1 px de padding en haut et en bas. */
const EXAM_ROW = 14;
/** Padding vertical d'une carte, réduit avant de retirer une ligne au titre ou aux horaires. */
const PADDINGS_Y = [5, 2] as const;
/** Padding horizontal d'une carte écrite à l'horizontale; nul à la verticale. */
const PADDING_X = 7;
/** Paddings horizontaux d'une carte courte, réduits avant que le titre ne passe sous trois lettres. */
const PADDINGS_X = [7, 4, 2, 0] as const;
/** Écart entre le titre et les horaires posés sur la même ligne (gap-1.5). */
export const INLINE_GAP = 6;
/**
 * Voie étroite de la vue semaine, à la verticale: colonne du titre en 12 px à 1.2, puis
 * colonne des horaires en 11 px à 1.05, chiffres sans jambage.
 */
export const VERTICAL_COLUMNS = 14.4 + 11.55;
/** Écart entre le titre et les horaires à sa suite, à la verticale (gap-1). */
const VERTICAL_GAP = 4;
/** Points de suspension posés par `text-overflow: ellipsis`. */
const ELLIPSIS = String.fromCharCode(0x2026);
/** Marge, au-delà de la largeur mesurée, sans laquelle Chromium lâche la dernière lettre devant eux. */
const ELLIPSIS_SLACK = 2;

/**
 * Horaires affichés: la plage sur une ligne ("10:30 - 12:00"), sur deux lignes coupées
 * après le tiret, le début seul ("10:30", la fin se lisant sur l'axe au bas de la carte),
 * ou rien quand même le début ne tient pas à côté de trois lettres du titre.
 */
export type TimeForm = "range" | "split" | "start" | "none";

export interface CardLayout {
  /** Écrite à la verticale: voie étroite, ou carte trop étroite pour l'heure de début. */
  vertical: boolean;
  /**
   * Lignes empilées (colonnes en voie étroite), titre et horaires sur une seule ligne, ou
   * serrés sur deux lignes à l'interligne 1, sans padding vertical (plus petites cartes).
   */
  mode: "stack" | "inline" | "compact";
  /** Lignes du titre au plus, points de suspension au-delà. */
  titleLines: 1 | 2;
  /** Titre réduit à 10 px, en dernier recours, sur les plus petites cartes. */
  titleSmall: boolean;
  time: TimeForm;
  /** Taille des horaires, en px: 11, ou 10 quand la place manque. */
  timeSize: number;
  /** Paddings vertical et horizontal, en px. */
  paddingY: number;
  paddingX: number;
  /** Pastille Examen: sur sa ligne au-dessus du titre, en tête du titre, ou absente. */
  examBadge: "row" | "title" | "none";
}

export interface CardMetrics {
  /** Hauteur de la carte et épaisseur de son contour, en px. */
  height: number;
  border: number;
  /** Largeur intérieure de la carte, contour ôté, en px. */
  width: number;
  /** Voie étroite d'un cours parallèle en vue semaine: tout s'écrit à la verticale. */
  narrow: boolean;
  week: boolean;
  exam: boolean;
  /** Largeurs sur une ligne, en 11 px, de "10:30 - 12:00", de "10:30 -" et de "10:30". */
  rangeWidth: number;
  splitWidth: number;
  startWidth: number;
  /** Largeur de "10:30" en 10 px, mesurée: les chiffres ne rapetissent pas en proportion. */
  startSmallWidth: number;
  /** Largeur du titre sur une ligne et de la pastille Examen. */
  titleWidth: number;
  badgeWidth: number;
  /** Largeur de la forme la plus courte du titre (`shortestTitle`), à sa taille puis en 10 px. */
  titleMinWidth: number;
  titleMinSmallWidth: number;
  /** Lignes que prend le titre complet dans la largeur de la carte. */
  titleNeed: number;
}

/** Plus courte forme lisible d'un titre: ses trois premières lettres et les points de suspension. */
export function shortestTitle(title: string): string {
  const letters = [...title];
  return letters.length <= 3 ? title : `${letters.slice(0, 3).join("").trimEnd()}${ELLIPSIS}`;
}

/**
 * Disposition de la carte, par ordre de priorité: le titre sur les lignes qu'il demande
 * (deux au plus), puis les horaires sous la forme la plus complète, puis le padding de
 * 5 px, réduit à 2 px avant de sacrifier une ligne. Quand même une ligne de titre et une
 * ligne d'horaires ne tiennent pas en hauteur, ils passent sur la même ligne, le titre
 * gardant au moins trois lettres: le padding horizontal se réduit, puis l'heure de début
 * passe en 10 px. Sinon, titre et heure de début se serrent sur deux lignes à l'interligne
 * 1, le titre en 10 px en dernier recours; sinon le titre reste seul. La salle n'est pas
 * décidée ici: dernière ligne, la carte la masque quand elle ne tient pas.
 * En voie étroite, ou quand même l'heure de début ne tient pas en largeur (panneau de
 * détail ouvert sur un écran moyen), tout s'écrit à la verticale: deux colonnes (titre,
 * horaires) si la largeur le permet, sinon les horaires à la suite du titre; une voie trop
 * courte pour l'heure de début à la verticale repasse à l'horizontale, serrée.
 */
export function cardLayout(m: CardMetrics): CardLayout {
  const inner = m.height - 2 * m.border;
  const titleSize = TITLE_SIZE[m.week ? "week" : "day"];
  const titleMin = Math.min(m.titleWidth, m.titleMinWidth + ELLIPSIS_SLACK);
  const base = {
    titleLines: 1,
    titleSmall: false,
    timeSize: TIME_SIZE,
    examBadge: "none",
  } as const;
  // Titre et heure de début serrés sur deux lignes, à l'interligne 1 et sans padding
  // vertical: l'heure en 10 px, le titre à sa taille, puis en 10 px.
  const compact = (): CardLayout | null => {
    for (const size of [titleSize, SMALL_TEXT]) {
      if (size + COMPACT_TIME_LINE > inner) continue;
      const title = size === titleSize ? titleMin : m.titleMinSmallWidth + ELLIPSIS_SLACK;
      const longest = Math.max(title, m.startSmallWidth);
      const paddingX = PADDINGS_X.find((p) => longest <= m.width - 2 * p);
      if (paddingX === undefined) continue;
      return {
        ...base,
        vertical: false,
        mode: "compact",
        titleSmall: size !== titleSize,
        time: "start",
        timeSize: SMALL_TEXT,
        paddingY: 0,
        paddingX,
      };
    }
    return null;
  };

  if (m.narrow || m.width - 2 * PADDING_X < m.startWidth) {
    // En colonne verticale, la longueur d'un texte est sa largeur sur une ligne; le padding
    // vertical se réduit, là aussi, avant que les horaires ne raccourcissent ou ne tombent.
    // Les horaires à la suite du titre lui laissent au moins trois lettres; dans leur propre
    // colonne, ils ne lui prennent rien.
    const twoColumns = m.width >= VERTICAL_COLUMNS;
    const forms: TimeForm[] = twoColumns ? ["range", "start"] : ["start"];
    const vertical = { ...base, vertical: true, mode: twoColumns ? "stack" : "inline" } as const;
    for (const time of forms) {
      const textWidth = time === "range" ? m.rangeWidth : m.startWidth;
      const length = twoColumns ? textWidth : titleMin + VERTICAL_GAP + textWidth;
      for (const paddingY of PADDINGS_Y) {
        if (length <= inner - 2 * paddingY) {
          return { ...vertical, time, paddingY, paddingX: 0 };
        }
      }
    }
    // Trop courte pour l'heure de début à la verticale: serrée à l'horizontale, sinon le
    // titre seul, sans padding.
    return compact() ?? { ...vertical, time: "none", paddingY: 0, paddingX: 0 };
  }

  const width = m.width - 2 * PADDING_X;
  const titleLine = TITLE_LINE[m.week ? "week" : "day"];
  const forms: TimeForm[] = [];
  if (m.rangeWidth <= width) forms.push("range");
  else if (m.splitWidth <= width) forms.push("split");
  forms.push("start");
  for (const titleLines of m.titleNeed >= 2 ? ([2, 1] as const) : ([1] as const)) {
    for (const time of forms) {
      const need = titleLines * titleLine + ROW_GAP + (time === "split" ? 2 : 1) * TIME_LINE;
      for (const paddingY of PADDINGS_Y) {
        const room = inner - 2 * paddingY;
        if (room < need) continue;
        // La pastille prend sa ligne s'il en reste une; sinon elle ouvre un titre sur deux
        // lignes; jamais elle ne remplace le titre sur sa seule ligne (le contour tireté
        // et le nom accessible disent encore l'examen).
        const examBadge = !m.exam
          ? "none"
          : room >= need + EXAM_ROW + ROW_GAP
            ? "row"
            : titleLines === 2
              ? "title"
              : "none";
        return {
          ...base,
          vertical: false,
          mode: "stack",
          titleLines,
          time,
          paddingY,
          paddingX: PADDING_X,
          examBadge,
        };
      }
    }
  }

  // Une seule ligne: la pastille seulement si le titre tient en entier à côté, la plage
  // entière seulement si elle y tient aussi, sinon le début.
  const fits = (...widths: number[]) =>
    widths.reduce((sum, w) => sum + w, 0) + INLINE_GAP * (widths.length - 1) <= width;
  const inline = { ...base, vertical: false, mode: "inline", paddingY: 0 } as const;
  const badge = m.exam && fits(m.badgeWidth, m.titleWidth, m.startWidth);
  if (badge || fits(m.titleWidth, m.startWidth)) {
    const lead = badge ? [m.badgeWidth, m.titleWidth] : [m.titleWidth];
    const time = fits(...lead, m.rangeWidth) ? "range" : "start";
    return { ...inline, time, paddingX: PADDING_X, examBadge: badge ? "title" : "none" };
  }
  // Titre tronqué: il garde au moins trois lettres à côté de l'heure de début, le padding
  // horizontal se réduisant, puis l'heure passant en 10 px.
  for (const timeSize of [TIME_SIZE, SMALL_TEXT]) {
    const start = timeSize === TIME_SIZE ? m.startWidth : m.startSmallWidth;
    for (const paddingX of PADDINGS_X.slice(0, 3)) {
      if (titleMin + INLINE_GAP + start <= m.width - 2 * paddingX) {
        return { ...inline, time: "start", timeSize, paddingX };
      }
    }
  }
  // Sans place pour rien d'autre, le titre seul prend toute la largeur.
  return compact() ?? { ...inline, time: "none", paddingX: PADDINGS_X[2] };
}

/** Éléments mesurés: la carte, son titre affiché, et les textes posés sur une ligne hors du flux. */
export interface CardRefs {
  card: RefObject<HTMLElement | null>;
  title: RefObject<HTMLElement | null>;
  range: RefObject<HTMLElement | null>;
  split: RefObject<HTMLElement | null>;
  start: RefObject<HTMLElement | null>;
  startSmall: RefObject<HTMLElement | null>;
  titleLine: RefObject<HTMLElement | null>;
  titleMin: RefObject<HTMLElement | null>;
  titleMinSmall: RefObject<HTMLElement | null>;
  badge: RefObject<HTMLElement | null>;
}

type Measured = Pick<
  CardMetrics,
  | "width"
  | "rangeWidth"
  | "splitWidth"
  | "startWidth"
  | "startSmallWidth"
  | "titleWidth"
  | "badgeWidth"
  | "titleMinWidth"
  | "titleMinSmallWidth"
  | "titleNeed"
>;

/** Avant toute mesure (rendu des tests unitaires): toute la place, la plage entière. */
const UNMEASURED: Measured = {
  width: Number.POSITIVE_INFINITY,
  rangeWidth: 0,
  splitWidth: 0,
  startWidth: 0,
  startSmallWidth: 0,
  titleWidth: 0,
  badgeWidth: 0,
  titleMinWidth: 0,
  titleMinSmallWidth: 0,
  titleNeed: 2,
};

/**
 * Disposition de la carte d'après ses mesures, relues avant la peinture à chaque
 * changement de taille de la carte, du titre ou d'un texte mesuré (fenêtre, panneau,
 * police chargée), comme `useFit`.
 */
export function useCardLayout(
  refs: CardRefs,
  params: Pick<CardMetrics, "height" | "border" | "narrow" | "week" | "exam">,
): CardLayout {
  const [measured, setMeasured] = useState<Measured>(UNMEASURED);
  const layout = cardLayout({ ...params, ...measured });
  const {
    card,
    title,
    range,
    split,
    start,
    startSmall,
    titleLine,
    titleMin,
    titleMinSmall,
    badge,
  } = refs;
  // Le titre affiché change d'élément avec le mode: on l'observe à nouveau.
  const { mode, vertical } = layout;
  useLayoutEffect(() => {
    const box = card.current;
    if (!box) return;
    // Largeur calculée plutôt que boîte à l'écran: le glissement d'un jour la déformerait.
    const width = (ref: RefObject<HTMLElement | null>) =>
      ref.current ? parseFloat(getComputedStyle(ref.current).width) : 0;
    // Lignes du titre entier: sa hauteur de défilement ignore la limite de lignes.
    const lines = (element: HTMLElement | null) =>
      element
        ? Math.round(element.scrollHeight / parseFloat(getComputedStyle(element).lineHeight))
        : 1;
    const measure = (): Measured => {
      const style = getComputedStyle(box);
      return {
        // Largeur intérieure, padding compris: elle ne dépend pas de l'orientation choisie.
        width:
          parseFloat(style.width) -
          parseFloat(style.borderLeftWidth) -
          parseFloat(style.borderRightWidth),
        rangeWidth: width(range),
        splitWidth: width(split),
        startWidth: width(start),
        startSmallWidth: width(startSmall),
        titleWidth: width(titleLine),
        badgeWidth: width(badge),
        titleMinWidth: width(titleMin),
        titleMinSmallWidth: width(titleMinSmall),
        titleNeed: lines(title.current),
      };
    };
    const update = (next: Measured) =>
      setMeasured((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
    // Mesure immédiate, appliquée avant la peinture: au changement de mode, sans attendre
    // l'observateur, dont la première livraison viendrait à l'image suivante.
    update(measure());
    const observer = new ResizeObserver(() => flushSync(() => update(measure())));
    const elements = [
      card,
      title,
      range,
      split,
      start,
      startSmall,
      titleLine,
      titleMin,
      titleMinSmall,
      badge,
    ];
    for (const ref of elements) {
      if (ref.current) observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, [
    card,
    title,
    range,
    split,
    start,
    startSmall,
    titleLine,
    titleMin,
    titleMinSmall,
    badge,
    mode,
    vertical,
  ]);
  return layout;
}
