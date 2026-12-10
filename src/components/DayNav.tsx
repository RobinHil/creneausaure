import { type FocusEvent, type ReactNode, useLayoutEffect, useRef } from "react";
import { useFit } from "../lib/useFit.ts";

interface DayNavProps {
  /** Libellé du jour affiché, entre les deux flèches */
  title: string;
  /**
   * Forme abrégée du titre, prise seulement quand le titre complet ne tient pas sur une
   * ligne entre les flèches, même réduit à la taille minimale; sans elle, le titre garde
   * sa taille et peut passer sur deux lignes.
   */
  shortTitle?: string;
  /** Mention sous le titre */
  subtitle: ReactNode;
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
  /** Pas des flèches: un jour (vue jour) ou une semaine (vue semaine). */
  unit?: "day" | "week";
  /** En-tête desktop sur une ligne: flèches serrées autour d'un titre de 22 px, sinon flèches aux bords. */
  inline?: boolean;
}

const labels = {
  day: { previous: "Jour précédent", next: "Jour suivant" },
  week: { previous: "Semaine précédente", next: "Semaine suivante" },
};

const arrow =
  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose disabled:cursor-default disabled:opacity-40";

/** Flèches rondes de 44 px autour de la date, désactivées aux bornes de la fenêtre. */
export default function DayNav({
  title,
  shortTitle,
  subtitle,
  hasPrevious,
  hasNext,
  onStep,
  unit = "day",
  inline = false,
}: DayNavProps) {
  const roomRef = useRef<HTMLDivElement>(null);
  const fullTitleRef = useRef<HTMLSpanElement>(null);
  const fit = useFit(roomRef, fullTitleRef, { enabled: shortTitle !== undefined });
  const titleFont = `font-titre leading-[1.05] first-letter:uppercase ${inline ? "text-[22px]" : "text-xl"}`;
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Flèche qui a le focus, gardée quand c'est sa désactivation qui le lui retire.
  const focusedArrow = useRef<"previous" | "next" | null>(null);
  // Une flèche qui se désactive à la borne perdrait le focus au profit de body:
  // il passe sur l'autre flèche. Selon le navigateur, le focus est retiré après
  // ce rendu ou dès que la flèche est désactivée.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    const lost = (arrow: "previous" | "next", ref: typeof nextRef) =>
      focused === ref.current ||
      (focusedArrow.current === arrow && (focused === null || focused === document.body));
    if (!hasNext && lost("next", nextRef)) previousRef.current?.focus();
    else if (!hasPrevious && lost("previous", previousRef)) nextRef.current?.focus();
  }, [hasPrevious, hasNext]);
  const track = (arrow: "previous" | "next") => ({
    onFocus: () => {
      focusedArrow.current = arrow;
    },
    onBlur: (event: FocusEvent<HTMLButtonElement>) => {
      if (!event.currentTarget.disabled) focusedArrow.current = null;
    },
  });
  return (
    <div className={`flex items-center ${inline ? "gap-2.5" : "justify-between gap-2"}`}>
      <button
        ref={previousRef}
        {...track("previous")}
        type="button"
        aria-label={labels[unit].previous}
        className={arrow}
        disabled={!hasPrevious}
        onClick={() => onStep(-1)}
      >
        <Chevron path="m15 18-6-6 6-6" />
      </button>
      {/* Entre les flèches aux bords, toute la place qui leur reste: c'est elle qui décide de la forme du titre. */}
      <div
        ref={roomRef}
        className={`relative flex min-w-0 flex-col gap-0.5 ${inline ? "" : "flex-1 items-center overflow-x-clip text-center"}`}
      >
        <h1
          aria-live="polite"
          className={`${titleFont} ${shortTitle ? "max-w-full whitespace-nowrap" : ""}`}
          style={fit.style}
        >
          {shortTitle && fit.short ? shortTitle : title}
        </h1>
        {shortTitle && (
          // Titre complet hors du flux, mesuré sur une ligne quelle que soit la forme affichée;
          // écrit par CSS pour rester hors du texte de la page.
          <span
            ref={fullTitleRef}
            data-text={title}
            className={`invisible absolute top-0 left-0 w-max whitespace-nowrap after:content-[attr(data-text)] ${titleFont}`}
          />
        )}
        <span className={`text-encre-douce ${inline ? "text-xs" : "text-[11px]"}`}>{subtitle}</span>
      </div>
      <button
        ref={nextRef}
        {...track("next")}
        type="button"
        aria-label={labels[unit].next}
        className={arrow}
        disabled={!hasNext}
        onClick={() => onStep(1)}
      >
        <Chevron path="m9 18 6-6-6-6" />
      </button>
    </div>
  );
}

function Chevron({ path }: { path: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
