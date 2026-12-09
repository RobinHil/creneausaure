import { formatTime } from "../lib/format.ts";

interface NowMarkerProps {
  top: number;
  now: Date;
  /** Étendue de la ligne: de l'axe au bord droit en vue jour, le seul jour courant en vue semaine. */
  className?: string;
}

/** Ligne rose de l'heure actuelle, par-dessus les cartes et les bandes. */
export default function NowMarker({ top, now, className = "right-0 left-[26px]" }: NowMarkerProps) {
  return (
    <div
      role="img"
      aria-label={`Il est ${formatTime(now)}`}
      className={`pointer-events-none absolute h-0.5 bg-rose ${className}`}
      style={{ top }}
    />
  );
}
