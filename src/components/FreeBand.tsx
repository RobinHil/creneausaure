import { type AxisSpan, PX_PER_MINUTE, WEEK_PX_PER_MINUTE, spanBox } from "../lib/dayLayout.ts";
import { formatAxisMinutes } from "../lib/freeSlots.ts";

/** En vue semaine, durée minimale d'un créneau pour porter sa pastille, en minutes. */
export const WEEK_PILL_MINUTES = 60;

interface FreeBandProps {
  slot: AxisSpan;
  /** Vue semaine: échelle 0.98, pastille réduite aux heures et seulement à partir d'une heure. */
  week?: boolean;
}

/** Bande hachurée d'un créneau libre commun, à travers les deux colonnes. */
export default function FreeBand({ slot, week }: FreeBandProps) {
  const box = spanBox(slot, week ? WEEK_PX_PER_MINUTE : PX_PER_MINUTE);
  const from = formatAxisMinutes(slot.from);
  const to = formatAxisMinutes(slot.to);
  const pill = week
    ? slot.to - slot.from >= WEEK_PILL_MINUTES && `${from} - ${to}`
    : `Libres ensemble ${from} - ${to}`;
  return (
    <li
      className="hachures-libre absolute inset-x-0 flex overflow-hidden items-center justify-center rounded-md border-2 border-libre text-encre"
      style={{ top: box.top, height: box.height }}
    >
      {pill && (
        <span
          aria-hidden="true"
          className={`inline-flex items-center gap-1 rounded-full border-2 border-libre bg-surface px-2 py-0.5 leading-none font-bold whitespace-nowrap ${week ? "text-[10px]" : "text-[11px]"}`}
        >
          {pill}
        </span>
      )}
      <span className="sr-only">{`Libres ensemble de ${from} à ${to}`}</span>
    </li>
  );
}
