import { type Axis, type AxisSpan, type Fade, fadeStyle, spanBox } from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import { bandFade, formatAxisMinutes, hasPill } from "../lib/freeSlots.ts";
import { Dino } from "./Dinos.tsx";

interface FreeBandProps {
  slot: AxisSpan;
  /** Échelle de l'axe, en px par minute */
  pxPerMinute: number;
  /** Heures de l'axe, dont les bornes estompent la bande qui les touche */
  axis: Axis;
  /** Vue semaine: pastille réduite aux heures et seulement à partir d'une heure. */
  week?: boolean;
  /** Dino tiré pour la pastille, si elle en a la place (pillHasDino) */
  dino?: Species;
}

/** Hauteur où se centre la pastille d'une bande estompée d'un seul côté, en px. */
const PILL_ZONE = 48;

/**
 * Place de la pastille: toute la bande, ou ses 48 premiers px du côté opposé à
 * l'estompage, assez pour la pastille même là où la partie opaque est plus courte.
 */
function pillZone({ top, bottom }: Fade, height: number) {
  const zone = Math.min(height, PILL_ZONE);
  if (top > 0 === bottom > 0) return { top: 0, bottom: 0 };
  return top > 0 ? { bottom: 0, height: zone } : { top: 0, height: zone };
}

/**
 * Bande hachurée d'un créneau libre commun, à travers les deux colonnes. Celle qui ouvre
 * ou ferme la journée s'estompe vers la borne de l'axe; sa pastille reste pleine, centrée
 * sur la partie opaque, contre le cours voisin.
 */
export default function FreeBand({ slot, pxPerMinute, axis, week, dino }: FreeBandProps) {
  const box = spanBox(slot, pxPerMinute);
  const fade = bandFade(slot, box.height, axis);
  const from = formatAxisMinutes(slot.from, axis);
  const to = formatAxisMinutes(slot.to, axis);
  const pill =
    hasPill(slot, week) && (week ? `${from} - ${to}` : `Libres ensemble ${from} - ${to}`);
  return (
    <li className="absolute inset-x-0 overflow-hidden" style={{ top: box.top, height: box.height }}>
      <span
        aria-hidden="true"
        className="hachures-libre absolute inset-0 rounded-md border-2 border-libre"
        style={fadeStyle(fade)}
      />
      {pill && (
        <span
          className="absolute inset-x-0 flex items-center justify-center"
          style={pillZone(fade, box.height)}
        >
          <span
            aria-hidden="true"
            className={`inline-flex items-center gap-1 rounded-full border-2 border-libre bg-surface px-2 py-0.5 leading-none font-bold whitespace-nowrap text-encre ${week ? "text-[10px]" : "text-[11px]"}`}
          >
            {dino && <Dino species={dino} humeur="content" className="size-[18px] shrink-0" />}
            {pill}
          </span>
        </span>
      )}
      <span className="sr-only">{`Libres ensemble de ${from} à ${to}`}</span>
    </li>
  );
}
