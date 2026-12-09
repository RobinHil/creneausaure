import { formatTime } from "../lib/format.ts";

/** Ligne rose de l'heure actuelle, de l'axe au bord droit, par-dessus les cartes et les bandes. */
export default function NowMarker({ top, now }: { top: number; now: Date }) {
  return (
    <div
      role="img"
      aria-label={`Il est ${formatTime(now)}`}
      className="pointer-events-none absolute right-0 left-[26px] h-0.5 bg-rose"
      style={{ top }}
    />
  );
}
