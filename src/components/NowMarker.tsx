import { NOW_DINO_SIZE } from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import { formatTime } from "../lib/format.ts";
import { Dino } from "./Dinos.tsx";

interface NowMarkerProps {
  top: number;
  now: Date;
  /** Étendue de la ligne: de l'axe au bord droit en vue jour, le seul jour courant en vue semaine. */
  className?: string;
  /** Vue jour: dino tiré, posé sur l'axe au bout de la ligne */
  dino?: Species;
}

/**
 * Ligne rose de l'heure actuelle, par-dessus les cartes (z-[1]) et les bandes: 2 px de rose dans un
 * liseré encre de 1 px, qui la détache à 3:1 au moins de tout ce qu'elle traverse (issue #111).
 */
export default function NowMarker({
  top,
  now,
  className = "right-0 left-[26px]",
  dino,
}: NowMarkerProps) {
  return (
    <>
      <div
        role="img"
        aria-label={`Il est ${formatTime(now)}`}
        className={`pointer-events-none absolute z-[2] h-1 border border-encre bg-rose ${className}`}
        // Le liseré déborde de 1 px de part et d'autre: le rose reste sur top et top + 1.
        style={{ top: top - 1 }}
      />
      {dino && (
        // Centré sur la ligne de 2 px, dans la marge de l'axe, avant les colonnes.
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-[2] left-[14px] flex size-[22px]"
          style={{ top: top + 1 - NOW_DINO_SIZE / 2 }}
        >
          <Dino species={dino} slot="now" humeur="content" className="size-full" />
        </span>
      )}
    </>
  );
}
