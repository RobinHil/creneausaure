import { type RefObject, useEffect, useRef, useState } from "react";

/**
 * Popover natif ouvert par un bouton de l'en-tête: posé sous le bouton, aligné sur son
 * bord droit, en position absolue dans la couche du dessus, il défile avec la page.
 * Un popover large (`width`, en px, ramené à l'écran moins 24 px) glisse vers la droite
 * plutôt que de sortir de l'écran: il garde alors 12 px de marge à gauche.
 * Rend les deux refs à poser et l'état ouvert, pour `aria-expanded`.
 */
export function usePopover(width = 0): {
  buttonRef: RefObject<HTMLButtonElement | null>;
  popoverRef: RefObject<HTMLDivElement | null>;
  open: boolean;
} {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const popover = popoverRef.current!;
    const place = () => {
      const button = buttonRef.current!.getBoundingClientRect();
      const viewport = document.documentElement.clientWidth;
      const right = Math.min(
        viewport - button.right,
        viewport - Math.min(width, viewport - 24) - 12,
      );
      popover.style.top = `${button.bottom + window.scrollY + 8}px`;
      popover.style.right = `${right - window.scrollX}px`;
    };
    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === "open") place();
    };
    const onToggle = (event: Event) => setOpen((event as ToggleEvent).newState === "open");
    popover.addEventListener("beforetoggle", onBeforeToggle);
    popover.addEventListener("toggle", onToggle);
    window.addEventListener("resize", place);
    return () => {
      popover.removeEventListener("beforetoggle", onBeforeToggle);
      popover.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", place);
    };
  }, [width]);

  return { buttonRef, popoverRef, open };
}
