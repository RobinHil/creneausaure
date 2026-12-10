interface WeekSelectorProps {
  /** Rang de la semaine affichée: 0 précédente, 1 en cours, 2 suivante */
  week: number;
  onSelect: (week: number) => void;
}

// Libellé court sous 82rem (xl), long au-delà (docs/DESIGN.md, en-tête).
const WEEKS = [
  { short: "Préc.", long: "Précédente" },
  { short: "Cette sem.", long: "Cette semaine" },
  { short: "Suiv.", long: "Suivante" },
];

/** Pastille à trois segments, le segment de la semaine affichée plein encre. */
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
            onClick={() => onSelect(index)}
            className={`min-h-10 flex-1 cursor-pointer px-1.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 ease-out first:rounded-l-full last:rounded-r-full not-first:border-l-2 not-first:border-encre relative before:absolute before:inset-x-0 before:-inset-y-0.5 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose motion-reduce:transition-none lg:px-3 ${active ? "bg-encre text-fond" : "bg-surface text-encre"}`}
          >
            <span className="xl:hidden">{label.short}</span>
            <span className="hidden xl:inline">{label.long}</span>
          </button>
        );
      })}
    </div>
  );
}
