// Feuille de détail mobile à crans qui suit le doigt (D032).
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { reducedMotion } from "./media.ts";

/** Crans de la feuille: tout le détail, résumé, fermée. */
export type Snap = "full" | "medium" | "closed";

/** Décalage vers le bas de chaque cran, en pixels CSS; `medium` absent quand la hauteur manque. */
export interface SnapOffsets {
  full: number;
  medium: number | null;
  closed: number;
}

/** Au-delà de cette vitesse (px/ms), le geste file au cran suivant dans son sens. */
export const FLICK_VELOCITY = 0.5;

/** Durée du calage sur un cran, dans la plage de docs/DESIGN.md (120 à 200 ms). */
const SNAP_DURATION = 200;

/** Un doigt immobile depuis ce délai (ms) avant de se lever ne lance plus la feuille. */
const STILL_AFTER = 100;

const SNAP_TRANSITION = `transform ${SNAP_DURATION}ms cubic-bezier(0, 0, 0.2, 1)`;

/**
 * Cran retenu au relâcher: un geste rapide va au premier cran au-delà de la position dans son
 * sens (vitesse positive: vers le bas), un geste lent au cran le plus proche.
 */
export function releaseSnap(offset: number, velocity: number, offsets: SnapOffsets): Snap {
  const snaps = (["full", "medium", "closed"] as const)
    .map((snap) => ({ snap, at: offsets[snap] }))
    .filter((s): s is { snap: Snap; at: number } => s.at !== null);
  if (velocity > FLICK_VELOCITY) {
    return (snaps.find((s) => s.at > offset) ?? snaps[snaps.length - 1]!).snap;
  }
  if (velocity < -FLICK_VELOCITY) {
    return (snaps.findLast((s) => s.at < offset) ?? snaps[0]!).snap;
  }
  return snaps.reduce((best, s) =>
    Math.abs(s.at - offset) < Math.abs(best.at - offset) ? s : best,
  ).snap;
}

interface SheetDragOptions {
  /** Feuille déplacée par `transform`, qui reçoit les gestes. */
  sheet: RefObject<HTMLElement | null>;
  /** Zone qui défile dans la feuille: au cran plein, la feuille ne descend que depuis son haut. */
  scroller: RefObject<HTMLElement | null>;
  /** Faux sur desktop: aucune position ni geste. */
  enabled: boolean;
  offsets: SnapOffsets | null;
  snap: Exclude<Snap, "closed">;
  onSnap: (snap: Exclude<Snap, "closed">) => void;
  /** Appelé quand la feuille part vers le bas pour se fermer (vrai), puis si un doigt la retient (faux). */
  onClosing?: (closing: boolean) => void;
  /** Appelé une fois la feuille descendue hors de l'écran. */
  onClosed: () => void;
}

/** Décalage courant, y compris au milieu d'un calage. */
function current(el: HTMLElement) {
  return new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
}

/** Fin de calage attendue par feuille (fermeture): annulée si la feuille repart d'ailleurs. */
const pending = new WeakMap<HTMLElement, () => void>();

/** Oublie la fin du calage en cours: un doigt qui rattrape la feuille ne la ferme pas. */
function cancelPending(el: HTMLElement) {
  pending.get(el)?.();
  pending.delete(el);
}

/** Pose la feuille à `offset`, en calage animé si demandé; `done` suit la fin du calage. */
function place(el: HTMLElement, offset: number, animate: boolean, done?: () => void) {
  cancelPending(el);
  const smooth = animate && !reducedMotion() && Math.abs(current(el) - offset) > 0.5;
  el.style.transition = smooth ? SNAP_TRANSITION : "none";
  el.style.transform = `translate3d(0, ${offset}px, 0)`;
  if (!done) return;
  if (!smooth) return done();
  // transitionend peut manquer (onglet caché, transition annulée): repli sur un délai.
  let finished = false;
  const finish = (event?: TransitionEvent) => {
    // Les transitions des contrôles de la feuille remontent jusqu'ici.
    if (finished || (event && event.target !== el)) return;
    finished = true;
    el.removeEventListener("transitionend", finish);
    clearTimeout(timer);
    pending.delete(el);
    done();
  };
  el.addEventListener("transitionend", finish);
  const timer = setTimeout(finish, SNAP_DURATION + 50);
  pending.set(el, () => {
    finished = true;
    el.removeEventListener("transitionend", finish);
    clearTimeout(timer);
  });
}

/** Rend la feuille à sa mise en page CSS. */
function unplace(el: HTMLElement) {
  cancelPending(el);
  el.style.transform = "";
  el.style.transition = "";
}

/** Rappels lus au moment du geste, toujours ceux du dernier rendu. */
type Latest = {
  current: {
    offsets: SnapOffsets | null;
    onClosing?: (closing: boolean) => void;
    onClosed: () => void;
  };
};

/** Descend la feuille hors de l'écran, puis la ferme; faux si elle n'est pas placée. */
function slideOut(el: HTMLElement, latest: Latest) {
  const { offsets, onClosing } = latest.current;
  if (!offsets) return false;
  onClosing?.(true);
  place(el, offsets.closed, true, () => latest.current.onClosed());
  return true;
}

/**
 * Place la feuille sur son cran et la fait suivre le doigt. Événements tactiles natifs (D010):
 * le premier `touchmove` décide si le geste déplace la feuille (`preventDefault`) ou laisse le
 * contenu défiler, ce que les Pointer Events ne permettent pas une fois le défilement parti.
 */
export function useSheetDrag({
  sheet,
  scroller,
  enabled,
  offsets,
  snap,
  onSnap,
  onClosing,
  onClosed,
}: SheetDragOptions): { close: () => boolean } {
  const placed = useRef(false);
  // Valeurs lues par les gestionnaires natifs, posés une seule fois.
  const latest = useRef({ offsets, snap, onSnap, onClosing, onClosed });
  useLayoutEffect(() => {
    latest.current = { offsets, snap, onSnap, onClosing, onClosed };
  });

  // Calage sur le cran demandé; sans animation à la première pose, ni quand seule la hauteur
  // visible change (barre du navigateur qui se replie): la feuille reste calée au bas visible.
  const placedSnap = useRef<typeof snap | null>(null);
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el) return;
    if (!enabled || !offsets) {
      unplace(el);
      placed.current = false;
      placedSnap.current = null;
      return;
    }
    const at = snap === "medium" && offsets.medium !== null ? offsets.medium : offsets.full;
    place(el, at, placed.current && placedSnap.current !== snap);
    placed.current = true;
    placedSnap.current = snap;
  }, [sheet, enabled, snap, offsets]);

  useEffect(() => {
    const el = sheet.current;
    if (!enabled || !el) return;
    let drag: {
      startX: number;
      startY: number;
      base: number;
      offset: number;
      moving: boolean | null;
      lastY: number;
      lastT: number;
      velocity: number;
      /** Feuille arrêtée en plein calage par cet appui. */
      caught: boolean;
    } | null = null;

    const onStart = (event: TouchEvent) => {
      const touch = event.touches.length === 1 ? event.touches[0] : undefined;
      // Un second doigt (zoom) rend la main au navigateur et la feuille à son cran.
      if (!touch || !latest.current.offsets) {
        if (drag?.moving) settle(drag.offset, 0);
        drag = null;
        return;
      }
      drag = {
        startX: touch.clientX,
        startY: touch.clientY,
        base: 0,
        offset: 0,
        moving: null,
        lastY: touch.clientY,
        lastT: event.timeStamp,
        velocity: 0,
        caught: pending.has(el),
      };
      // Un doigt posé sur la feuille qui se ferme la retient là où elle est.
      if (drag.caught) {
        place(el, current(el), false);
        latest.current.onClosing?.(false);
      }
    };

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      const { offsets: at, snap: shown } = latest.current;
      if (!drag || !touch || !at || event.touches.length > 1) return;
      const dy = touch.clientY - drag.startY;
      if (drag.moving === null) {
        const dx = touch.clientX - drag.startX;
        if (dy === 0 && dx === 0) return;
        // Un geste surtout horizontal ne concerne pas la feuille.
        if (Math.abs(dx) > Math.abs(dy)) {
          drag.moving = false;
          return;
        }
        // Plein cran: le contenu défile, la feuille ne descend que tirée depuis le haut du
        // contenu ou depuis la poignée.
        const list = scroller.current;
        const inList = list?.contains(event.target as Node) ?? false;
        const full = shown === "full" || at.medium === null;
        drag.moving = !full || !inList || (dy > 0 && list!.scrollTop <= 0);
        if (!drag.moving) return;
        // La feuille rattrape le doigt depuis son appui; reprise en plein calage, elle part de
        // là où elle est.
        drag.base = current(el);
        drag.offset = drag.base;
      }
      if (!drag.moving || !event.cancelable) return;
      event.preventDefault();
      drag.offset = Math.min(Math.max(drag.base + dy, at.full), at.closed);
      const dt = event.timeStamp - drag.lastT;
      if (dt > 0) {
        drag.velocity = 0.8 * ((touch.clientY - drag.lastY) / dt) + 0.2 * drag.velocity;
      }
      drag.lastY = touch.clientY;
      drag.lastT = event.timeStamp;
      place(el, drag.offset, false);
    };

    /** Cale la feuille lâchée à `offset` sur le cran que retient sa vitesse. */
    const settle = (offset: number, velocity: number) => {
      const { offsets: at, snap: shown, onSnap: setSnap } = latest.current;
      if (!at) return;
      const target = releaseSnap(offset, velocity, at);
      if (target === "closed") {
        slideOut(el, latest);
      } else if (target === shown) {
        place(el, at[target] ?? at.full, true);
      } else {
        setSnap(target);
      }
    };

    const onEnd = (event: TouchEvent) => {
      const gesture = drag;
      drag = null;
      if (!gesture?.moving) {
        // Retenue sans être déplacée: elle repart vers le cran le plus proche.
        if (gesture?.caught) settle(current(el), 0);
        return;
      }
      const still = event.timeStamp - gesture.lastT > STILL_AFTER;
      settle(gesture.offset, still ? 0 : gesture.velocity);
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [sheet, scroller, enabled]);

  return {
    /** Ferme la feuille en la descendant, comme un geste vers le bas. */
    close: () => (enabled && sheet.current ? slideOut(sheet.current, latest) : false),
  };
}
