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

export interface Fit {
  /** Vrai quand la forme complète ne tient pas, même à la taille minimale. */
  short: boolean;
  /** Taille et interligne imposés à la forme complète réduite; vide à la taille prévue. */
  style?: CSSProperties;
}

const AS_DESIGNED: Fit = { short: false };

/**
 * Forme de `text`, la forme complète posée sur une ligne hors du flux à sa taille prévue,
 * dans la largeur de contenu de `room`: telle quelle si elle tient; sinon réduite par pas de
 * 0.5 px jusqu'à `min`, l'interligne restant celui de la taille prévue pour que rien ne
 * bouge en hauteur; abrégée à la taille prévue en dernier recours. Relue avant la peinture
 * à chaque changement de taille de l'un ou de l'autre (fenêtre, panneau, police chargée).
 * Taille prévue sans `enabled` et hors navigateur (rendu des tests unitaires).
 */
export function useFit(
  room: RefObject<HTMLElement | null>,
  text: RefObject<HTMLElement | null>,
  { enabled = true, min = MIN_TITLE_SIZE } = {},
): Fit {
  const [fit, setFit] = useState<Fit>(AS_DESIGNED);
  useLayoutEffect(() => {
    const box = room.current;
    const label = text.current;
    if (!enabled || !box || !label) return;
    let last = "";
    const measure = (): Fit => {
      const width = contentWidth(label);
      // Demi-pixel de marge: les largeurs fractionnaires ne font pas basculer à tort.
      const space = contentWidth(box) + 0.5;
      if (width <= space) return AS_DESIGNED;
      const style = getComputedStyle(label);
      const size = parseFloat(style.fontSize);
      // La largeur d'une ligne suit la taille de la police.
      const fitted = Math.floor(((size * space) / width) * 2) / 2;
      if (fitted < min) return { short: true };
      return { short: false, style: { fontSize: `${fitted}px`, lineHeight: style.lineHeight } };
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
  }, [room, text, enabled, min]);
  return enabled ? fit : AS_DESIGNED;
}
