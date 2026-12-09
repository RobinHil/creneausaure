// Glissement horizontal au doigt pour changer de jour (docs/SPEC.md, parcours 5).
import { type TouchEvent, useRef } from "react";

/** Course horizontale minimale d'un glissement, en pixels CSS. */
export const SWIPE_MIN_DISTANCE = 50;

/** Le geste compte s'il est franchement horizontal: |dx| au moins deux fois |dy|. */
const HORIZONTAL_RATIO = 2;

/**
 * Pas indiqué par un déplacement du doigt: vers la gauche, jour suivant (1);
 * vers la droite, jour précédent (-1); trop court ou surtout vertical, rien (0).
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < HORIZONTAL_RATIO * Math.abs(dy)) {
    return 0;
  }
  return dx < 0 ? 1 : -1;
}

/**
 * Gestionnaires tactiles à poser sur la zone glissable. Ils ne font que lire le geste,
 * sans `preventDefault`: le défilement vertical natif reste intact.
 */
export function useSwipe(onSwipe: (delta: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(event: TouchEvent) {
      // Un second doigt (zoom) annule le geste en cours.
      const touch = event.touches.length === 1 ? event.touches[0] : undefined;
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd(event: TouchEvent) {
      const from = start.current;
      const touch = event.changedTouches[0];
      start.current = null;
      // Un autre doigt reste posé, même hors de la zone: c'est un pincement, pas un glissement.
      if (!from || !touch || event.touches.length > 0) return;
      const delta = swipeStep(touch.clientX - from.x, touch.clientY - from.y);
      if (delta) onSwipe(delta);
    },
    onTouchCancel() {
      start.current = null;
    },
  };
}
