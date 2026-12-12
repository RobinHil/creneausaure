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
/** Étiquette d'examen sur sa propre ligne: 10 px à 1.2 et 1 px de padding en haut et en bas. */
const EXAM_ROW = 14;
/** Étiquette d'examen en tête d'une ligne serrée: 10 px à l'interligne 1 et 1 px de padding. */
const COMPACT_BADGE = 12;
/** Écart entre l'étiquette d'examen et le titre ou les horaires qui la suivent. */
export const BADGE_GAP = 4;
/** Écart entre les horaires et les marques des cas particuliers (distanciel, cours commun). */
export const MARKER_GAP = 4;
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
  /**
   * Étiquette d'examen: sur sa ligne au-dessus du titre, en tête du titre, devant les
   * horaires, ou absente (cours ordinaire, ou place trop petite même pour sa forme courte).
   */
  examBadge: "row" | "title" | "time" | "none";
  /** Étiquette sous sa forme courte ("Part.", "Noté"). */
  badgeShort: boolean;
  /** Marques des cas particuliers à la suite des horaires, quand elles y tiennent. */
  markers: boolean;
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
  /** Largeur du titre sur une ligne. */
  titleWidth: number;
  /** Largeurs de l'étiquette d'examen, complète ("Partiel") et courte ("Part."). */
  badgeWidth: number;
  badgeShortWidth: number;
  /** Largeur des marques des cas particuliers (icônes de 11 px); 0 sans cas particulier. */
  markerWidth: number;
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
 * L'étiquette d'examen vient après le titre et l'heure de début, avant la plage entière:
 * complète quand elle tient, sinon courte, jamais rognée; elle ne prend jamais les trois
 * premières lettres du titre, sa seconde ligne seulement en dernier recours, et s'efface
 * là où même sa forme courte n'a pas de place. Les marques des cas particuliers suivent les horaires quand elles y
 * tiennent, sans rien leur prendre.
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
    badgeShort: false,
    markers: false,
  } as const;
  /** Formes de l'étiquette d'examen, de la plus complète à la plus courte. */
  const badges = m.exam
    ? ([
        { width: m.badgeWidth, short: false },
        { width: m.badgeShortWidth, short: true },
      ] as const)
    : [];
  const hasMarkers = m.markerWidth > 0;
  const markersFit = (used: number, space: number) =>
    hasMarkers && used + MARKER_GAP + m.markerWidth <= space;

  // Titre et heure de début serrés sur deux lignes, à l'interligne 1 et sans padding
  // vertical: l'heure en 10 px, le titre à sa taille, puis en 10 px; l'étiquette courte en
  // tête du titre si on la demande.
  const compact = (withBadge: boolean): CardLayout | null => {
    for (const size of [titleSize, SMALL_TEXT]) {
      const firstLine = withBadge ? Math.max(size, COMPACT_BADGE) : size;
      if (firstLine + COMPACT_TIME_LINE > inner) continue;
      const title = size === titleSize ? titleMin : m.titleMinSmallWidth + ELLIPSIS_SLACK;
      const lead = withBadge ? m.badgeShortWidth + BADGE_GAP : 0;
      const longest = Math.max(lead + title, m.startSmallWidth);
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
        examBadge: withBadge ? "title" : "none",
        badgeShort: withBadge,
        markers: markersFit(m.startSmallWidth, m.width - 2 * paddingX),
      };
    }
    return null;
  };
  /** Serrée avec l'étiquette s'il y en a une, sinon sans, sinon le titre seul. */
  const tightest = (fallback: CardLayout): CardLayout =>
    (m.exam ? compact(true) : null) ?? compact(false) ?? fallback;

  if (m.narrow || m.width - 2 * PADDING_X < m.startWidth) {
    // En colonne verticale, la longueur d'un texte est sa largeur sur une ligne; le padding
    // vertical se réduit, là aussi, avant que les horaires ne raccourcissent ou ne tombent.
    // Les horaires à la suite du titre lui laissent au moins trois lettres; dans leur propre
    // colonne, ils ne lui prennent rien. L'étiquette ouvre la colonne du titre.
    const twoColumns = m.width >= VERTICAL_COLUMNS;
    const forms: TimeForm[] = twoColumns ? ["range", "start"] : ["start"];
    const vertical = { ...base, vertical: true, mode: twoColumns ? "stack" : "inline" } as const;
    const attempt = (time: TimeForm, badge?: { width: number; short: boolean }) => {
      const textWidth = time === "range" ? m.rangeWidth : m.startWidth;
      const lead = badge ? badge.width + BADGE_GAP : 0;
      // En deux colonnes, le titre se tronque dans la sienne; l'étiquette lui laisse trois lettres.
      const length = twoColumns
        ? Math.max(badge ? lead + titleMin : 0, textWidth)
        : lead + titleMin + VERTICAL_GAP + textWidth;
      for (const paddingY of PADDINGS_Y) {
        const space = inner - 2 * paddingY;
        if (length > space) continue;
        return {
          ...vertical,
          time,
          paddingY,
          paddingX: 0,
          examBadge: badge ? "title" : "none",
          badgeShort: badge?.short ?? false,
          markers: twoColumns
            ? markersFit(textWidth, space)
            : markersFit(lead + titleMin + VERTICAL_GAP + textWidth, space),
        } as const;
      }
      return null;
    };
    for (const time of forms) {
      for (const badge of badges) {
        const layout = attempt(time, badge);
        if (layout) return layout;
      }
    }
    for (const time of forms) {
      const layout = attempt(time);
      if (layout) return layout;
    }
    // Trop courte pour l'heure de début à la verticale: serrée à l'horizontale, sinon le
    // titre seul, sans padding.
    return tightest({ ...vertical, time: "none", paddingY: 0, paddingX: 0 });
  }

  const width = m.width - 2 * PADDING_X;
  const titleLine = TITLE_LINE[m.week ? "week" : "day"];
  const forms: TimeForm[] = [];
  if (m.rangeWidth <= width) forms.push("range");
  else if (m.splitWidth <= width) forms.push("split");
  forms.push("start");
  const timeWidths = { range: m.rangeWidth, split: m.splitWidth, start: m.startWidth, none: 0 };
  // Étiquette d'une carte empilée: sur sa ligne s'il en reste une; sinon en tête du titre,
  // qui garde ses trois lettres (sur une seule ligne, la forme complète seulement si le
  // titre tient en entier à côté); sinon, courte, devant les horaires.
  const placeBadge = (room: number, titleLines: 1 | 2, timeWidth: number) => {
    // Padding horizontal de 7 px, puis de 4 px avant de renoncer à l'étiquette.
    for (const paddingX of [PADDING_X, PADDINGS_X[1]]) {
      const space = m.width - 2 * paddingX;
      if (room >= EXAM_ROW + ROW_GAP) {
        const badge = badges.find((b) => b.width <= space);
        if (badge) return { examBadge: "row", badgeShort: badge.short, paddingX } as const;
      }
      for (const badge of badges) {
        const title = titleLines === 2 || badge.short ? titleMin : m.titleWidth;
        if (badge.width + BADGE_GAP + title <= space) {
          return { examBadge: "title", badgeShort: badge.short, paddingX } as const;
        }
      }
      if (m.badgeShortWidth + BADGE_GAP + timeWidth <= space) {
        return { examBadge: "time", badgeShort: true, paddingX } as const;
      }
    }
    return null;
  };
  // Sans place pour l'étiquette, une forme plus courte des horaires ou un padding réduit
  // peut lui en faire, puis, en dernier recours, la seconde ligne du titre: le titre garde
  // sa première ligne, l'étiquette dit l'examen.
  let withoutBadge: CardLayout | null = null;
  for (const titleLines of m.titleNeed >= 2 ? ([2, 1] as const) : ([1] as const)) {
    for (const time of forms) {
      const need = titleLines * titleLine + ROW_GAP + (time === "split" ? 2 : 1) * TIME_LINE;
      for (const paddingY of PADDINGS_Y) {
        const room = inner - 2 * paddingY;
        if (room < need) continue;
        const badge = m.exam ? placeBadge(room - need, titleLines, timeWidths[time]) : null;
        const lead = badge?.examBadge === "time" ? m.badgeShortWidth + BADGE_GAP : 0;
        const layout: CardLayout = {
          ...base,
          vertical: false,
          mode: "stack",
          titleLines,
          time,
          paddingY,
          paddingX: PADDING_X,
          ...badge,
          markers: markersFit(
            lead + timeWidths[time],
            m.width - 2 * (badge?.paddingX ?? PADDING_X),
          ),
        };
        if (!m.exam || badge) return layout;
        withoutBadge ??= layout;
      }
    }
  }
  if (withoutBadge) return withoutBadge;

  // Une seule ligne: la plage entière seulement si elle y tient avec le titre entier, sinon
  // le début.
  const fits = (...widths: number[]) =>
    widths.reduce((sum, w) => sum + w, 0) + INLINE_GAP * (widths.length - 1) <= width;
  const inline = { ...base, vertical: false, mode: "inline", paddingY: 0 } as const;
  const timeOf = (...lead: number[]) => (fits(...lead, m.rangeWidth) ? "range" : "start");
  const inlineMarkers = (lead: number[], time: TimeForm, space: number) =>
    hasMarkers &&
    [...lead, timeWidths[time], m.markerWidth].reduce((sum, w) => sum + w, 0) +
      INLINE_GAP * (lead.length + 1) <=
      space;
  // Titre entier: avec l'étiquette complète, puis courte, puis sans étiquette.
  for (const badge of badges) {
    if (fits(badge.width, m.titleWidth, m.startWidth)) {
      const time = timeOf(badge.width, m.titleWidth);
      return {
        ...inline,
        time,
        paddingX: PADDING_X,
        examBadge: "title",
        badgeShort: badge.short,
        markers: inlineMarkers([badge.width, m.titleWidth], time, width),
      };
    }
  }
  // Titre tronqué: il garde au moins trois lettres à côté de l'heure de début, le padding
  // horizontal se réduisant, puis l'heure passant en 10 px.
  const truncated = (badge?: { width: number; short: boolean }): CardLayout | null => {
    for (const timeSize of [TIME_SIZE, SMALL_TEXT]) {
      const start = timeSize === TIME_SIZE ? m.startWidth : m.startSmallWidth;
      const lead = badge ? [badge.width, titleMin] : [titleMin];
      for (const paddingX of PADDINGS_X.slice(0, 3)) {
        const space = m.width - 2 * paddingX;
        if (lead.reduce((sum, w) => sum + w + INLINE_GAP, 0) + start <= space) {
          return {
            ...inline,
            time: "start",
            timeSize,
            paddingX,
            examBadge: badge ? "title" : "none",
            badgeShort: badge?.short ?? false,
            markers:
              hasMarkers &&
              lead.reduce((sum, w) => sum + w + INLINE_GAP, 0) +
                start +
                INLINE_GAP +
                m.markerWidth <=
                space,
          };
        }
      }
    }
    return null;
  };
  if (m.exam) {
    const layout = truncated({ width: m.badgeShortWidth, short: true }) ?? compact(true);
    if (layout) return layout;
  }
  if (fits(m.titleWidth, m.startWidth)) {
    const time = timeOf(m.titleWidth);
    return {
      ...inline,
      time,
      paddingX: PADDING_X,
      markers: inlineMarkers([m.titleWidth], time, width),
    };
  }
  // Sans place pour rien d'autre, le titre seul prend toute la largeur.
  return truncated() ?? compact(false) ?? { ...inline, time: "none", paddingX: PADDINGS_X[2] };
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
  badgeShort: RefObject<HTMLElement | null>;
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
  | "badgeShortWidth"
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
  badgeShortWidth: 0,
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
  params: Pick<CardMetrics, "height" | "border" | "narrow" | "week" | "exam" | "markerWidth">,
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
    badgeShort,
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
        badgeShortWidth: width(badgeShort),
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
      badgeShort,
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
    badgeShort,
    mode,
    vertical,
  ]);
  return layout;
}
