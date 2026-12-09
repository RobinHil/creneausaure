// Source d'heure unique de la page: l'application lit l'heure par `useNow`,
// les tests unitaires injectent une horloge et les e2e pilotent `page.clock`.
import { useEffect, useState } from "react";

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

const MINUTE = 60_000;

/** Délai jusqu'à la prochaine minute pleine, en millisecondes. */
export function msToNextMinute(instant: Date): number {
  return MINUTE - (instant.getTime() % MINUTE);
}

/** Heure de `clock`, relue à chaque minute pleine pour rafraîchir la vue sans rechargement. */
export function useNow(clock: Clock = systemClock): Date {
  const [now, setNow] = useState(() => clock());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = clock();
      setNow(current);
      timer = setTimeout(tick, msToNextMinute(current));
    };
    timer = setTimeout(tick, msToNextMinute(clock()));
    return () => clearTimeout(timer);
  }, [clock]);
  return now;
}
