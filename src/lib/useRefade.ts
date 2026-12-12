import { type RefObject, useLayoutEffect, useRef } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Fondu de 180 ms de l'élément quand `key` change, sans le remonter: les boutons qui l'ont
 * déclenché gardent le focus. Opacité seule (D040); un changement pendant le fondu repart de
 * l'opacité atteinte, sans retomber à 0. Rien avec prefers-reduced-motion.
 */
export function useRefade(ref: RefObject<HTMLElement | null>, key: string): void {
  const last = useRef(key);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    const element = ref.current;
    if (!element || reducedMotion()) return;
    const running = element.getAnimations();
    const from = running.length > 0 ? Number(getComputedStyle(element).opacity) : 0;
    for (const animation of running) animation.cancel();
    element.animate({ opacity: [from, 1] }, { duration: 180, easing: "ease-out" });
  }, [ref, key]);
}
