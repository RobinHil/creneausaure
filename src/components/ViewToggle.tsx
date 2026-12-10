import type { View } from "../lib/preferences.ts";

interface ViewToggleProps {
  view: View;
  onSelect: (view: View) => void;
}

const VIEWS: { view: View; label: string }[] = [
  { view: "day", label: "Jour" },
  { view: "week", label: "Semaine" },
];

/** Pastille Jour ou Semaine, le segment de la vue affichée plein encre. */
export default function ViewToggle({ view, onSelect }: ViewToggleProps) {
  return (
    <div role="group" aria-label="Vue" className="flex rounded-full border-2 border-encre">
      {VIEWS.map((item) => {
        const active = item.view === view;
        // Segment de 40 px dans un contour de 2 px: la cible s'étend sur le contour, 44 px.
        return (
          <button
            key={item.view}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(item.view)}
            className={`min-h-10 flex-1 cursor-pointer px-2.5 text-[13px] font-bold whitespace-nowrap transition-colors duration-150 ease-out first:rounded-l-full last:rounded-r-full not-first:border-l-2 not-first:border-encre relative before:absolute before:inset-x-0 before:-inset-y-0.5 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose motion-reduce:transition-none lg:px-3 ${active ? "bg-encre text-fond" : "bg-surface text-encre"}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
