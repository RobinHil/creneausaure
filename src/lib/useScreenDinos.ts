import { useEffect, useMemo, useState } from "react";
import {
  type DinoDraw,
  type FacingSeed,
  type ScreenDinos,
  type ScreenSlots,
  type Species,
  placeDinos,
  screenSeed,
} from "./drawDinos.ts";

/**
 * Dinos de l'écran, qui gardent leur espèce quand les emplacements changent autour d'eux (D055):
 * ouvrir, changer ou fermer le détail, redimensionner la fenêtre. Un emplacement déjà vu garde
 * son espèce, même absent un temps; un nouveau est tiré seul (`placeDinos`).
 *
 * `screen` désigne ce que la page montre (vue, jours, filtre de classe): en changer refait le
 * tirage de l'axe d'un bloc, comme à l'ouverture (D049), pour garder la répartition des doublons.
 * Il en va de même tant que l'écran n'a pas été peint: il se pose en plusieurs rendus avant la
 * première image (chaque carte signale sa place une fois son texte posé), et rien n'est retenu
 * avant elle.
 */
export function useScreenDinos(
  draw: DinoDraw,
  slots: ScreenSlots,
  screen: string,
  opening: FacingSeed | null = null,
): ScreenDinos {
  const [memory] = useState(() => new DinoMemory());
  // Emplacements identiques d'un rendu à l'autre (la minute qui passe, un panneau qui glisse):
  // même pose, sans revoir les places de l'axe.
  const slotsKey = JSON.stringify(slots);
  const known = memory.knownOn(screen);
  const skipped = memory.skippedOn(screen);
  // `opening`: graine de l'ouverture, qui change l'ordre des espèces de l'axe à chaque écran;
  // sans elle (tirage fixé des tests), tous les écrans suivent `draw`.
  const variation = opening === null ? undefined : screenSeed(opening, screen);
  const dinos = useMemo(
    () => placeDinos(draw, JSON.parse(slotsKey) as ScreenSlots, known, variation, skipped),
    [draw, slotsKey, known, variation, skipped],
  );
  useEffect(() => memory.remember(screen, dinos.assigned, dinos.dropped), [memory, screen, dinos]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => memory.paint());
    return () => cancelAnimationFrame(frame);
  }, [memory, screen]);
  return dinos;
}

/** Espèces posées sur l'écran en cours, retenues une fois celui-ci peint. */
class DinoMemory {
  private screen: string | null = null;
  private painted = false;
  private readonly kept = new Map<string, Species>();
  /** Places latérales laissées sans dino (D064), qui le restent tant que l'écran dure */
  private readonly dropped = new Set<string>();

  /** Espèces à garder: celles de l'écran `screen` s'il a été peint, sinon rien. */
  knownOn(screen: string): ReadonlyMap<string, Species> | undefined {
    return this.painted && this.screen === screen ? this.kept : undefined;
  }

  /** Places laissées sans dino de l'écran `screen` s'il a été peint, sinon rien. */
  skippedOn(screen: string): ReadonlySet<string> | undefined {
    return this.painted && this.screen === screen ? this.dropped : undefined;
  }

  /** Retient les espèces posées; un autre écran, ou un écran non peint, repart de rien. */
  remember(
    screen: string,
    assigned: ReadonlyMap<string, Species>,
    dropped: ReadonlySet<string> = new Set(),
  ) {
    if (this.screen !== screen) {
      this.screen = screen;
      this.painted = false;
    }
    if (!this.painted) {
      this.kept.clear();
      this.dropped.clear();
    }
    for (const [key, species] of assigned) this.kept.set(key, species);
    for (const key of dropped) this.dropped.add(key);
  }

  paint() {
    this.painted = true;
  }
}
