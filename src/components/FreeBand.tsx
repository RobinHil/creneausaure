import { type AxisSpan, spanBox } from "../lib/dayLayout.ts";
import { formatAxisMinutes } from "../lib/freeSlots.ts";

/** Bande hachurée d'un créneau libre commun, à travers les deux colonnes. */
export default function FreeBand({ slot }: { slot: AxisSpan }) {
  const box = spanBox(slot);
  const from = formatAxisMinutes(slot.from);
  const to = formatAxisMinutes(slot.to);
  return (
    <li
      className="hachures-libre absolute inset-x-0 flex items-center justify-center rounded-md border-2 border-libre text-encre"
      style={{ top: box.top, height: box.height }}
    >
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-1 rounded-full border-2 border-libre bg-surface px-2 py-0.5 text-[11px] leading-none font-bold whitespace-nowrap"
      >
        {`Libres ensemble ${from} - ${to}`}
      </span>
      <span className="sr-only">{`Libres ensemble de ${from} à ${to}`}</span>
    </li>
  );
}
