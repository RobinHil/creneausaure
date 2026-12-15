import { createContext, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { PillSize, PillSizes } from "../lib/dinoSpots.ts";

/**
 * Mesure de chaque pastille de bande libre (`pillKey`), lue par un observateur partagé une fois
 * la bande posée (D065, D066): `dinoSpots` compare avec elle les deux dispositions des dinos
 * d'une bande. Sans application (tests d'un composant seul), aucune mesure et rien à observer.
 */
export interface PillSizing {
  sizes: PillSizes;
  /**
   * Observe la zone de la pastille (`room`) et la pastille affichée (`shown`, qui peut changer
   * de forme) d'une bande, lit leur largeur tout de suite puis à chaque changement de taille.
   * Rend de quoi cesser d'observer.
   */
  watch: (key: string, room: HTMLElement, shown: HTMLElement | null) => () => void;
}

export const PillSizing = createContext<PillSizing>({
  sizes: new Map(),
  watch: () => () => {},
});

/** Mesure de la bande `key` qui change: une mise à jour, la même pour toutes les bandes d'une image. */
export type PillBatch = ReadonlyMap<string, PillSize>;

/**
 * Mesures connues complétées de `batch`: les mêmes (même objet) quand aucune valeur ne change,
 * un seul nouvel ensemble sinon, quel que soit le nombre de bandes qui bougent.
 */
export function mergeSizes(known: PillSizes, batch: PillBatch): PillSizes {
  let next: Map<string, PillSize> | undefined;
  for (const [key, size] of batch) {
    const last = known.get(key);
    if (last?.room === size.room && last.pill === size.pill) continue;
    (next ??= new Map(known)).set(key, size);
  }
  return next ?? known;
}

/** Ce que l'observateur partagé doit connaître de l'environnement: ses sorties et son `ResizeObserver`. */
interface PillObserverOptions {
  /** Reçoit les mesures lues: `frame` quand elles viennent d'un changement de taille observé. */
  publish: (batch: PillBatch, frame: boolean) => void;
  /** Constructeur du `ResizeObserver`, celui du navigateur par défaut (absent du rendu serveur des tests). */
  Observer?: typeof ResizeObserver;
}

/**
 * Un seul `ResizeObserver` pour toutes les bandes libres: les tailles changées dans la même
 * image sont lues ensemble et publiées en une fois, au lieu d'un rendu de `App` par bande.
 */
export function createPillObserver({ publish, Observer }: PillObserverOptions) {
  const bands = new Map<string, { room: HTMLElement; shown: HTMLElement | null }>();
  const keyOf = new Map<Element, string>();
  const read = (key: string): PillSize | undefined => {
    const band = bands.get(key);
    return band && { room: band.room.offsetWidth, pill: band.shown?.offsetWidth ?? 0 };
  };
  let observer: ResizeObserver | undefined;
  const shared = () =>
    (observer ??= new (Observer ?? ResizeObserver)((entries) => {
      const batch = new Map<string, PillSize>();
      for (const { target } of entries) {
        const key = keyOf.get(target);
        const size = key === undefined ? undefined : read(key);
        if (key !== undefined && size) batch.set(key, size);
      }
      if (batch.size > 0) publish(batch, true);
    }));
  return {
    watch(key: string, room: HTMLElement, shown: HTMLElement | null) {
      bands.set(key, { room, shown });
      const elements = shown ? [room, shown] : [room];
      for (const element of elements) {
        keyOf.set(element, key);
        shared().observe(element);
      }
      publish(new Map([[key, read(key)!]]), false);
      return () => {
        for (const element of elements) {
          keyOf.delete(element);
          observer?.unobserve(element);
        }
        if (bands.get(key)?.room === room) bands.delete(key);
      };
    },
    disconnect() {
      observer?.disconnect();
      observer = undefined;
      bands.clear();
      keyOf.clear();
    },
  };
}

/** Mesures connues des pastilles, et l'observation que chaque bande en demande. */
export function usePillSizing(): PillSizing {
  const [sizes, setSizes] = useState<PillSizes>(new Map());
  const [observer] = useState(() =>
    createPillObserver({
      // Lecture d'une bande qui se pose: avec les autres de son commit, avant la peinture. Lecture
      // d'un changement de taille: un seul rendu, forcé avant la peinture comme `useFit`.
      publish: (batch, frame) => {
        const apply = () => setSizes((known) => mergeSizes(known, batch));
        if (frame) flushSync(apply);
        else apply();
      },
    }),
  );
  useEffect(() => () => observer.disconnect(), [observer]);
  return useMemo(() => ({ sizes, watch: observer.watch }), [sizes, observer]);
}
