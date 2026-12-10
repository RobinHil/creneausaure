// Disposition d'une carte de cours selon sa place mesurée: le titre d'abord, puis les
// horaires, toujours présents, puis la salle, qui s'efface la première (docs/DESIGN.md).
import { type RefObject, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

/** Interlignes en px: titre en 13 px (12 en vue semaine) et horaires en 11 px, à 1.2. */
const TITLE_LINE = { day: 15.6, week: 14.4 } as const;
const TIME_LINE = 13.2;
/** Écart vertical entre deux lignes de la carte (gap-0.5). */
const ROW_GAP = 2;
/** Pastille Examen sur sa propre ligne: 10 px à 1.2 et 1 px de padding en haut et en bas. */
const EXAM_ROW = 14;
/** Padding vertical d'une carte, réduit avant de retirer une ligne au titre ou aux horaires. */
const PADDINGS_Y = [5, 2] as const;
/** Padding horizontal d'une carte écrite à l'horizontale; nul à la verticale. */
const PADDING_X = 7;
/** Écart entre le titre et les horaires posés sur la même ligne (gap-1.5). */
export const INLINE_GAP = 6;
/**
 * Voie étroite de la vue semaine, à la verticale: colonne du titre en 12 px à 1.2, puis
 * colonne des horaires en 11 px à 1.05, chiffres sans jambage.
 */
export const VERTICAL_COLUMNS = 14.4 + 11.55;

/**
 * Horaires affichés: la plage sur une ligne ("10:30 - 12:00"), sur deux lignes coupées
 * après le tiret, le début seul ("10:30", la fin se lisant sur l'axe au bas de la carte),
 * ou rien quand même le début ne tient pas (voie étroite d'un cours de 30 minutes).
 */
export type TimeForm = "range" | "split" | "start" | "none";

export interface CardLayout {
  /** Écrite à la verticale: voie étroite, ou carte trop étroite pour l'heure de début. */
  vertical: boolean;
  /** Lignes empilées (colonnes en voie étroite), ou titre et horaires sur une seule ligne. */
  mode: "stack" | "inline";
  /** Lignes du titre au plus, points de suspension au-delà. */
  titleLines: 1 | 2;
  time: TimeForm;
  /** Padding vertical, en px. */
  paddingY: number;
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
  /** Largeurs sur une ligne de "10:30 - 12:00", de "10:30 -" et de "10:30". */
  rangeWidth: number;
  splitWidth: number;
  startWidth: number;
  /** Largeur du titre sur une ligne et de la pastille Examen. */
  titleWidth: number;
  badgeWidth: number;
  /** Lignes que prend le titre complet dans la largeur de la carte. */
  titleNeed: number;
}

/**
 * Disposition de la carte, par ordre de priorité: le titre sur les lignes qu'il demande
 * (deux au plus), puis les horaires sous la forme la plus complète, puis le padding de
 * 5 px, réduit à 2 px avant de sacrifier une ligne. Quand même une ligne de titre et une
 * ligne d'horaires ne tiennent pas en hauteur, ils passent sur la même ligne. La salle
 * n'est pas décidée ici: dernière ligne, la carte la masque quand elle ne tient pas.
 * En voie étroite, ou quand même l'heure de début ne tient pas en largeur (panneau de
 * détail ouvert sur un écran moyen), tout s'écrit à la verticale: deux colonnes (titre,
 * horaires) si la largeur le permet, sinon les horaires à la suite du titre.
 */
export function cardLayout(m: CardMetrics): CardLayout {
  const inner = m.height - 2 * m.border;
  const width = m.width - 2 * PADDING_X;
  if (m.narrow || width < m.startWidth) {
    // En colonne verticale, la longueur d'un texte est sa largeur sur une ligne; le padding
    // vertical se réduit, là aussi, avant que les horaires ne raccourcissent ou ne tombent.
    const twoColumns = m.width >= VERTICAL_COLUMNS;
    const forms: TimeForm[] = twoColumns ? ["range", "start"] : ["start"];
    const vertical = {
      vertical: true,
      mode: twoColumns ? "stack" : "inline",
      titleLines: 1,
    } as const;
    for (const time of forms) {
      const textWidth = time === "range" ? m.rangeWidth : m.startWidth;
      for (const paddingY of PADDINGS_Y) {
        if (textWidth <= inner - 2 * paddingY) {
          return { ...vertical, time, paddingY, examBadge: "none" };
        }
      }
    }
    return { ...vertical, time: "none", paddingY: PADDINGS_Y[0], examBadge: "none" };
  }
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
        return { vertical: false, mode: "stack", titleLines, time, paddingY, examBadge };
      }
    }
  }
  // Une seule ligne: la pastille seulement si le titre tient en entier à côté, la plage
  // entière seulement si elle y tient aussi, sinon le début.
  const fits = (...widths: number[]) =>
    widths.reduce((sum, w) => sum + w, 0) + INLINE_GAP * (widths.length - 1) <= width;
  const badge = m.exam && fits(m.badgeWidth, m.titleWidth, m.startWidth);
  const lead = badge ? [m.badgeWidth, m.titleWidth] : [m.titleWidth];
  return {
    vertical: false,
    mode: "inline",
    titleLines: 1,
    time: fits(...lead, m.rangeWidth) ? "range" : "start",
    paddingY: 0,
    examBadge: badge ? "title" : "none",
  };
}

/** Éléments mesurés: la carte, son titre affiché, et les textes posés sur une ligne hors du flux. */
export interface CardRefs {
  card: RefObject<HTMLElement | null>;
  title: RefObject<HTMLElement | null>;
  range: RefObject<HTMLElement | null>;
  split: RefObject<HTMLElement | null>;
  start: RefObject<HTMLElement | null>;
  titleLine: RefObject<HTMLElement | null>;
  badge: RefObject<HTMLElement | null>;
}

type Measured = Pick<
  CardMetrics,
  "width" | "rangeWidth" | "splitWidth" | "startWidth" | "titleWidth" | "badgeWidth" | "titleNeed"
>;

/** Avant toute mesure (rendu des tests unitaires): toute la place, la plage entière. */
const UNMEASURED: Measured = {
  width: Number.POSITIVE_INFINITY,
  rangeWidth: 0,
  splitWidth: 0,
  startWidth: 0,
  titleWidth: 0,
  badgeWidth: 0,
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
  const { card, title, range, split, start, titleLine, badge } = refs;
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
        titleWidth: width(titleLine),
        badgeWidth: width(badge),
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
    for (const ref of [card, title, range, split, start, titleLine, badge]) {
      if (ref.current) observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, [card, title, range, split, start, titleLine, badge, mode, vertical]);
  return layout;
}
