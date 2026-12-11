import { SEGMENT_FILL } from "./segmentFill.ts";

interface WeekSelectorProps {
  /** Rang de la semaine affichée: 0 précédente, 1 en cours, 2 suivante */
  week: number;
  onSelect: (week: number) => void;
}

// Libellé court sous 85rem (xl), long au-delà (docs/DESIGN.md, en-tête).
const WEEKS = [
  { short: "Préc.", long: "Précédente" },
  { short: "Cette sem.", long: "Cette semaine" },
  { short: "Suiv.", long: "Suivante" },
];

/** Pastille à trois segments, le segment de la semaine affichée plein encre, en fondu. */
export default function WeekSelector({ week, onSelect }: WeekSelectorProps) {
  return (
    <div role="group" aria-label="Semaine" className="flex rounded-full border-2 border-encre">
      {WEEKS.map((label, index) => {
        const active = index === week;
        // Segment de 40 px dans un contour de 2 px: la cible s'étend sur le contour, 44 px.
        return (
          <button
            key={label.long}
            type="button"
            aria-pressed={active}
            data-short={label.short}
            data-long={label.long}
            onClick={() => onSelect(index)}
            className={`min-h-10 flex-1 cursor-pointer px-1.5 text-xs font-bold whitespace-nowrap first:rounded-l-full last:rounded-r-full not-first:border-l-2 not-first:border-encre relative before:absolute before:inset-x-0 before:-inset-y-0.5 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose lg:px-3 bg-surface text-encre after:content-[attr(data-short)_/_""] xl:after:content-[attr(data-long)_/_""] ${SEGMENT_FILL}`}
          >
            <span className="xl:hidden">{label.short}</span>
            <span className="hidden xl:inline">{label.long}</span>
          </button>
        );
      })}
    </div>
  );
}
