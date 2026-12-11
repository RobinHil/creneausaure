// Hauteur de l'axe horaire laissée par la mise en page, d'où son échelle (#69).
import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

/**
 * Hauteur en px de l'axe `axis`, fixée par le CSS (reste de l'écran, minimum en paysage):
 * mesurée avant la première peinture, puis à chaque changement de taille (fenêtre, rotation,
 * barre d'adresse mobile, bandeau des périodes), toujours avant la peinture pour que rien
 * ne saute. Null tant que l'axe n'a pas été mesuré (avant le montage, rendu des tests
 * unitaires).
 */
export function useAxisHeight(axis: HTMLElement | null): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!axis) return;
    const measure = () => {
      const { height } = axis.getBoundingClientRect();
      if (height > 0) setHeight(height);
    };
    measure();
    const observer = new ResizeObserver(() => flushSync(measure));
    observer.observe(axis);
    return () => observer.disconnect();
  }, [axis]);
  return height;
}
