// Glissement horizontal au doigt pour changer de jour (docs/SPEC.md, parcours 5; D010).
import { type TouchEvent, useRef } from "react";

/** Course horizontale minimale d'un glissement, en pixels CSS. */
export const SWIPE_MIN_DISTANCE = 50;

/** Le geste compte s'il est franchement horizontal: |dx| au moins deux fois |dy|. */
const HORIZONTAL_RATIO = 2;

/** Déplacement du doigt, en pixels CSS, au-delà duquel le geste choisit son axe. */
const LOCK_DISTANCE = 8;

/** Retour en place d'un geste qui n'a pas assez glissé, comme les autres mouvements (D040). */
export const RETURN_DURATION = 180;
const RETURN_TRANSITION = `transform ${RETURN_DURATION}ms cubic-bezier(0, 0, 0.2, 1), opacity ${RETURN_DURATION}ms cubic-bezier(0, 0, 0.2, 1)`;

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
 * Position du jour sous le doigt à `offset` px de sa place: il suit le doigt et s'estompe
 * jusqu'à 40 % vers le jour qui vient; sans jour de ce côté (borne de la fenêtre), il ne
 * suit qu'au tiers et reste opaque.
 */
export function dragPose(offset: number, canStep: boolean): { x: number; opacity: number } {
  if (!canStep) return { x: offset / 3, opacity: 1 };
  return { x: offset, opacity: Math.max(0.4, 1 - Math.abs(offset) / 250) };
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Décalage et opacité courants, y compris au milieu d'un retour en place. */
function current(el: HTMLElement) {
  const style = getComputedStyle(el);
  return { x: new DOMMatrixReadOnly(style.transform).m41, opacity: Number(style.opacity) };
}

function pose(el: HTMLElement, x: number, opacity: number) {
  el.style.transition = "none";
  el.style.transform = `translate3d(${x}px, 0, 0)`;
  el.style.opacity = String(opacity);
}

/**
 * Le jour revient en place; la pose finale reste en style (transform identité): ôter
 * `transform` changerait la mise en page à la fin du mouvement.
 */
function goBack(el: HTMLElement) {
  el.style.transition = reducedMotion() ? "none" : RETURN_TRANSITION;
  el.style.transform = "translate3d(0, 0, 0)";
  el.style.opacity = "";
}

interface Gesture {
  x: number;
  y: number;
  /** Décalage du jour à l'appui: un doigt peut le rattraper pendant son retour. */
  base: number;
  axis: "x" | "y" | null;
}

/** Page agrandie à deux doigts: un doigt seul la déplace, il ne fait pas glisser le jour. */
const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

/**
 * Gestionnaires tactiles à poser sur le jour glissable, sans `preventDefault` ni
 * `touch-action`: le navigateur garde le défilement, le zoom à deux doigts ou par double tap,
 * et le déplacement d'une page agrandie, pendant lequel le jour ne bouge pas (la vue jour ne
 * défile pas à l'horizontale à l'échelle 1). Le jour suit le doigt par `transform`; relâché
 * assez loin vers un jour qui existe, il passe la main à `onSwipe` (le jour suivant arrive
 * depuis son opacité), sinon il revient en place.
 */
export function useSwipe(onSwipe: (delta: -1 | 1) => void, canSwipe: (delta: -1 | 1) => boolean) {
  const gesture = useRef<Gesture | null>(null);

  const offsetOf = (g: Gesture, touch: { clientX: number }) => touch.clientX - g.x + g.base;
  const stepOf = (offset: number): -1 | 1 => (offset < 0 ? 1 : -1);

  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      const el = event.currentTarget;
      const was = gesture.current;
      // Un second doigt (zoom) annule le geste en cours et rend le jour à sa place.
      const touch = event.touches.length === 1 ? event.touches[0] : undefined;
      if (!touch || zoomed()) {
        if (was?.axis === "x") goBack(el);
        gesture.current = null;
        return;
      }
      // Jour rattrapé pendant son retour: il repart de là où il est.
      const returning = el.getAnimations().some((a) => a instanceof CSSTransition);
      const at = returning ? current(el) : null;
      if (at) pose(el, at.x, at.opacity);
      gesture.current = { x: touch.clientX, y: touch.clientY, base: at?.x ?? 0, axis: null };
    },
    onTouchMove(event: TouchEvent<HTMLElement>) {
      const g = gesture.current;
      const touch = event.touches[0];
      if (!g || !touch || event.touches.length > 1 || g.axis === "y") return;
      if (g.axis === null) {
        const dx = touch.clientX - g.x;
        const dy = touch.clientY - g.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK_DISTANCE) return;
        // Un geste surtout vertical reste au défilement de la page.
        g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (g.axis === "y") return;
      }
      const offset = offsetOf(g, touch);
      const { x, opacity } = dragPose(offset, canSwipe(stepOf(offset)));
      pose(event.currentTarget, x, opacity);
    },
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const g = gesture.current;
      const touch = event.changedTouches[0];
      gesture.current = null;
      if (!g || !touch) return;
      const el = event.currentTarget;
      // Un autre doigt reste posé, même hors de la zone: c'est un pincement, pas un glissement.
      const delta =
        event.touches.length > 0 || g.axis === "y"
          ? 0
          : swipeStep(offsetOf(g, touch), touch.clientY - g.y);
      if (delta && canSwipe(delta)) onSwipe(delta);
      else if (g.axis === "x" || g.base !== 0) goBack(el);
    },
    onTouchCancel(event: TouchEvent<HTMLElement>) {
      if (gesture.current?.axis === "x") goBack(event.currentTarget);
      gesture.current = null;
    },
  };
}
