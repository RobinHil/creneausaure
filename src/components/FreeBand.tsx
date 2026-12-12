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
  /** Vue semaine: pastille seulement à partir d'une heure, en 10 px. */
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
 * Bande d'un créneau libre commun, à travers les deux colonnes: voile, fines hachures et
 * contour fin, en retrait des cartes de cours, et une pastille de ses seuls horaires (D045).
 * Celle qui ouvre ou ferme la journée s'estompe vers la borne de l'axe; sa pastille reste
 * pleine, centrée sur la partie opaque, contre le cours voisin.
 */
export default function FreeBand({ slot, pxPerMinute, axis, week, dino }: FreeBandProps) {
  const box = spanBox(slot, pxPerMinute);
  const fade = bandFade(slot, box.height, axis);
  const hours = `${formatAxisMinutes(slot.from, axis)} - ${formatAxisMinutes(slot.to, axis)}`;
  return (
    <li className="absolute inset-x-0 overflow-hidden" style={{ top: box.top, height: box.height }}>
      <span
        aria-hidden="true"
        className="hachures-libre absolute inset-0 rounded-lg border border-libre/70"
        style={fadeStyle(fade)}
      />
      {hasPill(slot, week) && (
        <span
          className="absolute inset-x-0 flex items-center justify-center"
          style={pillZone(fade, box.height)}
        >
          <span
            aria-hidden="true"
            className={`inline-flex items-center gap-1 rounded-full border border-libre bg-surface px-2 py-0.5 leading-none font-semibold whitespace-nowrap text-encre tabular-nums ${week ? "text-[10px]" : "text-[11px]"}`}
          >
            {dino && <Dino species={dino} humeur="content" className="size-[18px] shrink-0" />}
            {hours}
          </span>
        </span>
      )}
      <span className="sr-only">{`Créneau libre commun, ${hours}`}</span>
    </li>
  );
}
