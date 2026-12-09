import { AXIS_END_HOUR, AXIS_START_HOUR } from "../lib/dayLayout.ts";
import { NOW_DINO_SIZE } from "./NowMarker.tsx";

const hours = Array.from(
  { length: AXIS_END_HOUR - AXIS_START_HOUR + 1 },
  (_, i) => AXIS_START_HOUR + i,
);

/** Demi-hauteur d'une heure de l'axe (10 px), en px. */
const LABEL_HALF_HEIGHT = 7;

interface HourAxisProps {
  pxPerMinute: number;
  /** Vue jour: hauteur de la ligne de l'heure, dont le dino masque l'heure qu'il couvrirait. */
  nowTop?: number | null;
}

/** Heures de 8:00 à 20:00 dans une marge de 34 px, et leurs lignes pointillées jusqu'au bord droit. */
export default function HourAxis({ pxPerMinute, nowTop = null }: HourAxisProps) {
  return hours.map((hour) => {
    const top = Math.round((hour - AXIS_START_HOUR) * 60 * pxPerMinute);
    // Aucun dino posé sur une heure: celle qu'il chevaucherait s'efface.
    const covered =
      nowTop !== null && Math.abs(top - nowTop) < NOW_DINO_SIZE / 2 + LABEL_HALF_HEIGHT;
    return (
      <div key={hour} aria-hidden="true">
        <span
          className={`absolute left-0 w-[30px] text-right text-[10px] text-encre-douce ${covered ? "invisible" : ""}`}
          style={{ top: top - 7 }}
        >
          {`${hour}:00`}
        </span>
        <div
          className="absolute right-0 left-[34px] border-t border-dashed border-fond-points"
          style={{ top }}
        />
      </div>
    );
  });
}
