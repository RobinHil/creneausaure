import { useEffect, useState } from "react";
import { reducedMotion } from "./media.ts";

/** Durée du fondu des dinos que Dino+ ajoute ou retire, celle de `--animate-fondu` (src/index.css), en ms. */
export const FADE_MS = 180;

/** Sens du fondu en cours: "in" les dinos apparaissent, "out" ils s'effacent avant de partir. */
export type DinoFade = "in" | "out";

interface Phase {
  enabled: boolean;
  /** Dinos de Dino+ posés dans le tirage: aussi pendant le fondu de sortie, où ils s'effacent encore */
  drawn: boolean;
  fade: DinoFade | null;
}

/**
 * Phase d'affichage de Dino+ (D062). Activé, les dinos entrent au tirage tout de suite et
 * apparaissent en fondu; désactivé, ils s'effacent en fondu puis quittent le tirage, qui ne pose
 * plus que les dinos affichés. Avec prefers-reduced-motion, tout change d'un coup. Les dinos qui
 * restent gardent leur espèce (mémoire de `useScreenDinos`, D055).
 */
export function useDinoPlus(enabled: boolean): { drawn: boolean; fade: DinoFade | null } {
  const [phase, setPhase] = useState<Phase>({ enabled, drawn: enabled, fade: null });
  if (phase.enabled !== enabled) {
    // Réglage changé: posé pendant le rendu, pour que le premier rendu montre déjà la bonne phase.
    setPhase(
      reducedMotion()
        ? { enabled, drawn: enabled, fade: null }
        : { enabled, drawn: true, fade: enabled ? "in" : "out" },
    );
  }
  const { fade } = phase;
  useEffect(() => {
    if (fade === null) return;
    const timer = setTimeout(
      () => setPhase((now) => ({ ...now, drawn: now.enabled, fade: null })),
      FADE_MS,
    );
    return () => clearTimeout(timer);
  }, [fade, phase.enabled]);
  return { drawn: phase.drawn, fade };
}
