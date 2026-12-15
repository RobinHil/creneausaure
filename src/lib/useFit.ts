// Forme d'un libellé selon la place réellement disponible: complète, au besoin un peu
// plus petite, et abrégée seulement quand même la taille minimale ne suffit pas.
import { type CSSProperties, type RefObject, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

/** Plus petite taille, en px, à laquelle un titre en Bagel reste lisible (docs/DESIGN.md). */
export const MIN_TITLE_SIZE = 17;

/** Largeur de contenu de `element`, sans les transformations (glissement d'un jour à l'autre). */
function contentWidth(element: HTMLElement): number {
  const style = getComputedStyle(element);
  const width = parseFloat(style.width);
  if (style.boxSizing !== "border-box") return width;
  return (
    width -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight) -
    parseFloat(style.borderLeftWidth) -
    parseFloat(style.borderRightWidth)
  );
}

/** Ornement posé devant le libellé, large de `em` fois la taille du texte et de `gap` px de plus. */
export interface Adornment {
  em: number;
  gap: number;
}

export interface Fit {
  /** Vrai quand la forme complète ne tient pas, même à la taille minimale. */
  short: boolean;
  /** Vrai quand l'ornement ne tient pas avec le libellé complet, même à la taille minimale. */
  bare?: boolean;
  /** Taille et interligne imposés à la forme complète réduite; vide à la taille prévue. */
  style?: CSSProperties;
}

const AS_DESIGNED: Fit = { short: false };

/** Forme de `fit` sans son ornement: seul le libellé a sa place (et non plus l'abréviation). */
const BARE: Fit = { short: false, bare: true };

/**
 * Taille, en px, à laquelle un texte large de `width` à sa taille prévue `size` tient dans
 * `space`: `size` s'il y tient déjà (à un demi-pixel près, pour les largeurs fractionnaires),
 * sinon la plus grande taille au pas de 0.5 px qui y tient vraiment, au moins `min`; `null`
 * quand même `min` ne suffit pas. La largeur d'une ligne suit la taille de la police.
 */
export function fittedSize(width: number, space: number, size: number, min: number): number | null {
  if (!(width > 0) || !(space > 0) || !(size > 0)) return size;
  if (width <= space + 0.5) return size;
  const fitted = Math.floor(((size * space) / width) * 2) / 2;
  return fitted < min ? null : fitted;
}

/**
 * Forme d'un libellé large de `width` à sa taille prévue `size` dans `space`: voir `useFit`.
 * `lineHeight` est l'interligne de la taille prévue, gardé quand la taille baisse.
 */
export function shapeOf(
  width: number,
  space: number,
  size: number,
  lineHeight: string,
  min: number,
  adornment?: Adornment,
): Fit {
  // Ornement compté dans la largeur proportionnelle à la taille, son écart en px à part.
  const withDino = adornment
    ? space > adornment.gap
      ? fittedSize(width + adornment.em * size, space - adornment.gap, size, min)
      : null
    : fittedSize(width, space, size, min);
  const fitted = withDino ?? (adornment ? fittedSize(width, space, size, min) : null);
  if (fitted === null) return { short: true };
  const bare = adornment !== undefined && withDino === null;
  if (fitted === size) return bare ? BARE : AS_DESIGNED;
  return {
    short: false,
    ...(bare && { bare }),
    style: { fontSize: `${fitted}px`, lineHeight },
  };
}

/**
 * Forme de `text`, la forme complète posée sur une ligne hors du flux à sa taille prévue,
 * dans la largeur de contenu de `room`: telle quelle si elle tient; sinon réduite par pas de
 * 0.5 px jusqu'à `min`, l'interligne restant celui de la taille prévue pour que rien ne
 * bouge en hauteur; abrégée à la taille prévue en dernier recours. Relue avant la peinture
 * à chaque changement de taille de l'un ou de l'autre (fenêtre, panneau, police chargée).
 * Taille prévue sans `enabled` et hors navigateur (rendu des tests unitaires).
 *
 * Avec `adornment`, la place du libellé est celle qui reste après lui: l'ornement rétrécit avec
 * le texte, et c'est lui qui disparaît (`bare`) avant que le libellé ne passe à sa forme abrégée.
 */
export function useFit(
  room: RefObject<HTMLElement | null>,
  text: RefObject<HTMLElement | null>,
  {
    enabled = true,
    min = MIN_TITLE_SIZE,
    adornment,
  }: { enabled?: boolean; min?: number; adornment?: Adornment } = {},
): Fit {
  const [fit, setFit] = useState<Fit>(AS_DESIGNED);
  // Largeurs de l'ornement lues une à une: l'objet reçu change à chaque rendu.
  const em = adornment?.em;
  const gap = adornment?.gap;
  useLayoutEffect(() => {
    const box = room.current;
    const label = text.current;
    if (!enabled || !box || !label) return;
    let last = "";
    const measure = (): Fit => {
      const style = getComputedStyle(label);
      return shapeOf(
        contentWidth(label),
        contentWidth(box),
        parseFloat(style.fontSize),
        style.lineHeight,
        min,
        em === undefined || gap === undefined ? undefined : { em, gap },
      );
    };
    // La première lecture arrive dès l'observation, avant la première peinture.
    const observer = new ResizeObserver(() => {
      const next = measure();
      const key = JSON.stringify(next);
      if (key === last) return;
      last = key;
      flushSync(() => setFit(next));
    });
    observer.observe(box);
    observer.observe(label);
    return () => observer.disconnect();
  }, [room, text, enabled, min, em, gap]);
  return enabled ? fit : AS_DESIGNED;
}
