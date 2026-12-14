// Partie de l'écran que le navigateur laisse voir, pour la feuille de détail mobile (D051).
import { type RefObject, useLayoutEffect } from "react";

/** Hauteur visible et partie du bas masquée par une barre du navigateur, en pixels CSS. */
export interface VisibleViewport {
  height: number;
  hidden: number;
}

/** Ce que la lecture a besoin de `window`; remplaçable dans les tests unitaires. */
export interface ViewportSource {
  innerHeight: number;
  visualViewport: Pick<VisualViewport, "height" | "offsetTop" | "scale"> | null;
}

/**
 * Hauteur visible: celle du viewport visuel, que `dvh` ne réduit pas toujours pour une barre
 * d'adresse posée en bas (Brave). `hidden` est ce que cette barre recouvre sous la mise en
 * page, où `bottom: 0` d'un élément fixe ancrerait sa base. Page agrandie au pincement, le
 * viewport visuel n'est plus l'écran: la mise en page seule fait foi.
 */
export function readVisibleViewport(source: ViewportSource): VisibleViewport {
  const visual = source.visualViewport;
  const layout = source.innerHeight;
  if (!visual || visual.scale > 1.01) return { height: layout, hidden: 0 };
  const hidden = Math.min(Math.max(layout - (visual.offsetTop + visual.height), 0), layout);
  return { height: Math.min(visual.height, layout), hidden };
}

/**
 * Pose `--visible-height` et `--visible-hidden` sur l'élément (feuille de détail) et les tient à
 * jour quand la barre se replie ou revient. Écrit en style direct, sans rendu React: la mise
 * en page suit l'événement, avant la peinture suivante.
 */
export function useVisibleViewport(target: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const el = target.current;
    if (!el || !enabled) return;
    const visual = window.visualViewport;
    const apply = () => {
      const { height, hidden } = readVisibleViewport(window);
      el.style.setProperty("--visible-height", `${height}px`);
      el.style.setProperty("--visible-hidden", `${hidden}px`);
    };
    apply();
    window.addEventListener("resize", apply);
    visual?.addEventListener("resize", apply);
    visual?.addEventListener("scroll", apply);
    return () => {
      window.removeEventListener("resize", apply);
      visual?.removeEventListener("resize", apply);
      visual?.removeEventListener("scroll", apply);
      el.style.removeProperty("--visible-height");
      el.style.removeProperty("--visible-hidden");
    };
  }, [target, enabled]);
}
