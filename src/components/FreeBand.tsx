import { type CSSProperties, useRef } from "react";
import { type Axis, fadeStyle } from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import {
  type FreeBandLayout,
  MIN_PILL_SIZE,
  formatAxisMinutes,
  pickPillForm,
  pillZone,
} from "../lib/freeSlots.ts";
import { useFit } from "../lib/useFit.ts";
import { Dino } from "./Dinos.tsx";

interface FreeBandProps {
  /** Bande placée sur l'axe (freeBands) */
  band: FreeBandLayout;
  /** Heures de l'axe, pour écrire les horaires */
  axis: Axis;
  /** Vue semaine: pastille en 10 px. */
  week?: boolean;
  /** Dino tiré pour la pastille, si elle en a la place */
  dino?: Species;
}

/**
 * Pastille d'horaires. Dino, espaces et marges sont en em: toute la pastille suit la taille
 * du texte quand `useFit` la réduit, et la largeur mesurée à la taille prévue reste juste.
 * `ghost` pose un espace à la place du dino, pour la copie mesurée hors du flux.
 */
function Pill({
  text,
  dino,
  ghost,
  week,
  style,
}: {
  text: string;
  dino?: Species;
  ghost?: boolean;
  week?: boolean;
  style?: CSSProperties;
}) {
  // Dino de 18 px à la taille prévue (11 px en vue jour, 10 px en vue semaine).
  const spot = week ? "size-[1.8em]" : "size-[1.64em]";
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`inline-flex items-center rounded-full border border-libre bg-surface leading-none font-semibold whitespace-nowrap text-encre tabular-nums ${week ? "gap-[0.4em] px-[0.8em] py-[0.2em] text-[10px]" : "gap-[0.36em] px-[0.73em] py-[0.18em] text-[11px]"}`}
    >
      {dino && ghost && <span className={`${spot} shrink-0`} />}
      {dino && !ghost && <Dino species={dino} humeur="content" className={`${spot} shrink-0`} />}
      {ghost ? <span data-text={text} className="after:content-[attr(data-text)]" /> : text}
    </span>
  );
}

/**
 * Bande d'un créneau libre commun, à travers les deux colonnes: voile, fines hachures et
 * contour fin, en retrait des cartes de cours, et une pastille de ses seuls horaires (D045).
 * Celle qui ouvre ou ferme la journée s'estompe vers la borne de l'axe; sa pastille reste
 * pleine, centrée sur la partie opaque, contre le cours voisin. Trop courte, elle n'est
 * plus dessinée, ou perd sa pastille plutôt que de la trancher (#116); trop étroite, la
 * pastille se dégrade comme les autres libellés (`useFit`): réduite, sans dino, heure de
 * début seule, puis omise (#138).
 */
export default function FreeBand({ band, axis, week, dino }: FreeBandProps) {
  const { slot, box, fade } = band;
  const from = formatAxisMinutes(slot.from, axis);
  const hours = `${from} - ${formatAxisMinutes(slot.to, axis)}`;
  const size = week ? "text-[10px]" : "text-[11px]";
  const roomRef = useRef<HTMLSpanElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const plainRef = useRef<HTMLSpanElement>(null);
  const startRef = useRef<HTMLSpanElement>(null);
  const options = { enabled: band.pill, min: MIN_PILL_SIZE };
  const withDino = useFit(roomRef, fullRef, { ...options, enabled: band.pill && !!dino });
  const plain = useFit(roomRef, plainRef, options);
  const start = useFit(roomRef, startRef, options);
  const { form, style } = pickPillForm(dino ? withDino : null, plain, start);
  const ghost = `invisible absolute top-0 left-0 w-max ${size}`;
  return (
    <li className="absolute inset-x-0 overflow-hidden" style={{ top: box.top, height: box.height }}>
      {band.drawn && (
        <span
          aria-hidden="true"
          className="hachures-libre absolute inset-0 rounded-lg border border-libre/70"
          style={fadeStyle(fade)}
        />
      )}
      {band.pill && (
        <span
          ref={roomRef}
          className="absolute inset-x-0 flex items-center justify-center px-1"
          style={pillZone(fade, box.height)}
        >
          {form !== "none" && (
            <Pill
              text={form === "start" ? from : hours}
              dino={form === "full" ? dino : undefined}
              week={week}
              style={style}
            />
          )}
          {/* Les formes mesurées hors du flux à leur taille prévue, quelle que soit celle affichée. */}
          <span ref={fullRef} data-measure aria-hidden="true" className={ghost}>
            {dino && <Pill text={hours} dino={dino} week={week} ghost />}
          </span>
          <span ref={plainRef} data-measure aria-hidden="true" className={ghost}>
            <Pill text={hours} week={week} ghost />
          </span>
          <span ref={startRef} data-measure aria-hidden="true" className={ghost}>
            <Pill text={from} week={week} ghost />
          </span>
        </span>
      )}
      <span className="sr-only">{`Créneau libre commun, ${hours}`}</span>
    </li>
  );
}
