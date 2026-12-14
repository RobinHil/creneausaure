// Largeur de l'écran, lue par une media query pour suivre le redimensionnement.
import { useCallback, useSyncExternalStore } from "react";

/** À partir de 64rem, la page s'ouvre en vue semaine (docs/SPEC.md, Périmètre). */
export const WIDE_QUERY = "(min-width: 64rem)";

/**
 * À partir de 68rem, les marges de la colonne de 48rem de la vue jour, moins leurs 24 px de
 * bord, laissent la place d'un dino d'au moins 64 px (src/index.css, `dino-place-large`).
 */
export const MARGINS_QUERY = "(min-width: 68rem)";

/** Vrai si l'appareil demande moins de mouvement, relu à chaque appel. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Vrai tant que `query` s'applique; faux hors navigateur (rendu des tests unitaires). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
