import { type Axis, HOUR_LABEL_ABOVE, dinoCoversHour, formatAxisHour } from "../lib/dayLayout.ts";

interface HourAxisProps {
  /** Heures couvertes par l'axe (axisFor) */
  axis: Axis;
  /**
   * Échelle mesurée de l'axe, en px par minute; sans elle (attente statique, avant toute
   * mesure), les heures se placent en pourcentage de la hauteur de l'axe.
   */
  pxPerMinute?: number;
  /** Vue jour: hauteur de la ligne de l'heure, dont le dino masque l'heure qu'il couvrirait. */
  nowTop?: number | null;
}

/**
 * Heures pleines de l'axe dans une marge de 34 px, minuit écrit "00:00", et leurs lignes
 * pointillées jusqu'au bord droit.
 */
export default function HourAxis({ axis, pxPerMinute, nowTop = null }: HourAxisProps) {
  const count = axis.end - axis.start;
  return Array.from({ length: count + 1 }, (_, i) => {
    const hour = axis.start + i;
    const top = pxPerMinute === undefined ? null : Math.round(i * 60 * pxPerMinute);
    const share = `${(i / count) * 100}%`;
    // Aucun dino posé sur une heure: celle qu'il chevaucherait s'efface.
    const covered = top !== null && nowTop !== null && dinoCoversHour(nowTop, top);
    return (
      <div key={hour} aria-hidden="true">
        <span
          className={`absolute left-0 w-[30px] text-right text-[10px] text-encre-douce ${covered ? "invisible" : ""}`}
          style={{
            top: top === null ? `calc(${share} - ${HOUR_LABEL_ABOVE}px)` : top - HOUR_LABEL_ABOVE,
          }}
        >
          {formatAxisHour(hour)}
        </span>
        <div
          className="absolute right-0 left-[34px] border-t border-dashed border-fond-points"
          style={{ top: top ?? share }}
        />
      </div>
    );
  });
}
