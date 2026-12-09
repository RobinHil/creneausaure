// Largeur de l'écran, lue par une media query pour suivre le redimensionnement.
import { useSyncExternalStore } from "react";

/** À partir de 64rem, la page s'ouvre en vue semaine (docs/SPEC.md, Périmètre). */
export const WIDE_QUERY = "(min-width: 64rem)";

/** Vrai tant que `query` s'applique; faux hors navigateur (rendu des tests unitaires). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
