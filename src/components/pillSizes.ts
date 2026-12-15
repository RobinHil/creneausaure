import { createContext, useCallback, useMemo, useState } from "react";
import type { PillSize, PillSizes } from "../lib/dinoSpots.ts";

/**
 * Mesure de chaque pastille de bande libre (`pillKey`), signalée par sa bande une fois posée
 * (D064): `dinoSpots` compare avec elle les deux dispositions des dinos d'une bande. Sans
 * application (tests d'un composant seul), aucune mesure et rien à signaler.
 */
export interface PillSizing {
  sizes: PillSizes;
  report: (key: string, size: PillSize) => void;
}

export const PillSizing = createContext<PillSizing>({ sizes: new Map(), report: () => {} });

/** Mesures connues des pastilles, et le signalement que chaque bande en fait. */
export function usePillSizing(): PillSizing {
  const [sizes, setSizes] = useState<PillSizes>(new Map());
  const report = useCallback(
    (key: string, size: PillSize) =>
      setSizes((known) => {
        const last = known.get(key);
        if (last?.room === size.room && last.pill === size.pill) return known;
        return new Map(known).set(key, size);
      }),
    [],
  );
  return useMemo(() => ({ sizes, report }), [sizes, report]);
}
