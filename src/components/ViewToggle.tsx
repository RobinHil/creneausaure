import type { View } from "../lib/preferences.ts";
import { SEGMENT_FILL } from "./segmentFill.ts";

interface ViewToggleProps {
  view: View;
  onSelect: (view: View) => void;
}

const VIEWS: { view: View; label: string }[] = [
  { view: "day", label: "Jour" },
  { view: "week", label: "Semaine" },
];

/** Pastille Jour ou Semaine, le segment de la vue affichée plein encre, en fondu. */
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
            data-label={item.label}
            onClick={() => onSelect(item.view)}
            className={`min-h-10 flex-1 cursor-pointer px-2.5 text-[13px] font-bold whitespace-nowrap first:rounded-l-full last:rounded-r-full not-first:border-l-2 not-first:border-encre relative before:absolute before:inset-x-0 before:-inset-y-0.5 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose lg:px-3 bg-surface text-encre after:content-[attr(data-label)_/_""] ${SEGMENT_FILL}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
