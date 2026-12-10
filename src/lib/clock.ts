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

/** Page dont la visibilité déclenche une relecture de l'heure (`document` dans l'application). */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
}

/**
 * Relit l'heure de `clock` à chaque minute pleine et dès que la page redevient
 * visible: un onglet en arrière-plan voit ses minuteries ralenties, voire gelées.
 * Renvoie la fonction qui arrête la veille.
 */
export function watchNow(
  clock: Clock,
  onTick: (now: Date) => void,
  page: VisibilitySource,
): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const tick = () => {
    clearTimeout(timer);
    const current = clock();
    onTick(current);
    timer = setTimeout(tick, msToNextMinute(current));
  };
  const onVisibilityChange = () => {
    if (page.visibilityState === "visible") tick();
  };
  timer = setTimeout(tick, msToNextMinute(clock()));
  page.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    clearTimeout(timer);
    page.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

/** Heure de `clock`, relue à chaque minute pleine et au retour sur l'onglet, sans rechargement. */
export function useNow(clock: Clock = systemClock): Date {
  const [now, setNow] = useState(() => clock());
  useEffect(() => watchNow(clock, setNow, document), [clock]);
  return now;
}
