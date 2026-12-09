import type { ReactNode } from "react";

interface DayNavProps {
  /** Libellé du jour affiché, entre les deux flèches */
  title: string;
  /** Mention sous le titre */
  subtitle: ReactNode;
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
}

const arrow =
  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose disabled:cursor-default disabled:opacity-40";

/** Flèches rondes de 44 px autour de la date, désactivées aux bornes de la fenêtre. */
export default function DayNav({ title, subtitle, hasPrevious, hasNext, onStep }: DayNavProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        aria-label="Jour précédent"
        className={arrow}
        disabled={!hasPrevious}
        onClick={() => onStep(-1)}
      >
        <Chevron path="m15 18-6-6 6-6" />
      </button>
      <div className="flex min-w-0 flex-col items-center gap-0.5 text-center">
        <h1 aria-live="polite" className="font-titre text-xl leading-[1.05] first-letter:uppercase">
          {title}
        </h1>
        <span className="text-[11px] text-encre-douce">{subtitle}</span>
      </div>
      <button
        type="button"
        aria-label="Jour suivant"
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
