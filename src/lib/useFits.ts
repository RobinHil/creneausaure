// Choix entre la forme complète d'un libellé et son abrégée, d'après la place réellement disponible.
import { type RefObject, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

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

/**
 * Vrai tant que `text`, la forme complète posée sur une ligne hors du flux, tient dans la
 * largeur de contenu de `room`. Relu avant la peinture à chaque changement de taille de l'un
 * ou de l'autre (fenêtre, panneau, police chargée), pour passer d'une forme à l'autre sans
 * image intermédiaire. Vrai sans `enabled` et hors navigateur (rendu des tests unitaires).
 */
export function useFits(
  room: RefObject<HTMLElement | null>,
  text: RefObject<HTMLElement | null>,
  enabled = true,
): boolean {
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const box = room.current;
    const label = text.current;
    if (!enabled || !box || !label) return;
    // Demi-pixel de marge: les largeurs fractionnaires ne font pas basculer à tort.
    const measure = () => contentWidth(label) <= contentWidth(box) + 0.5;
    // La première lecture arrive dès l'observation, avant la première peinture.
    const observer = new ResizeObserver(() => {
      const next = measure();
      flushSync(() => setFits(next));
    });
    observer.observe(box);
    observer.observe(label);
    return () => observer.disconnect();
  }, [room, text, enabled]);
  return enabled ? fits : true;
}
