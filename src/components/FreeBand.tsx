import { type CSSProperties, type Ref, useContext, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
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
import { PillSizing } from "./pillSizes.ts";

interface FreeBandProps {
  /** Bande placée sur l'axe (freeBands) */
  band: FreeBandLayout;
  /** Heures de l'axe, pour écrire les horaires */
  axis: Axis;
  /** Vue semaine: pastille en 10 px. */
  week?: boolean;
  /** Dino tiré pour la pastille, si elle en a la place */
  dino?: Species;
  /** Clé de la pastille (pillKey), qui garde le sens de son dino */
  slot?: string;
}

/** Taille du dino d'une pastille: 18 px à la taille prévue, ou 12 px au moins. */
type DinoSize = "large" | "small";

/**
 * Pastille d'horaires. Dino, espaces et marges sont en em: toute la pastille suit la taille
 * du texte quand `useFit` la réduit, et la largeur mesurée à la taille prévue reste juste.
 * Le petit dino fait 1,2 em: 12 px au moins, la plus petite taille du texte étant 10 px, et
 * la pastille reste sous les 20 px de sa bande. `ghost` pose un espace à la place du dino,
 * pour la copie mesurée hors du flux.
 */
function Pill({
  text,
  dino,
  slot,
  size = "large",
  ghost,
  week,
  compact,
  style,
  ref,
}: {
  text: string;
  dino?: Species;
  slot?: string;
  size?: DinoSize;
  ghost?: boolean;
  week?: boolean;
  compact?: boolean;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
}) {
  // Dino de 18 px à la taille prévue (11 px en vue jour, 10 px en vue semaine).
  const large = week ? "size-[1.8em]" : "size-[1.64em]";
  const spot = size === "large" ? large : "size-[1.2em]";
  // Compacte: ni contour ni marge verticale, la hauteur du texte (D059).
  const shape = compact
    ? "px-[0.6em]"
    : `border border-libre ${week ? "gap-[0.4em] px-[0.8em] py-[0.2em]" : "gap-[0.36em] px-[0.73em] py-[0.18em]"}`;
  return (
    <span
      ref={ref}
      aria-hidden="true"
      style={style}
      className={`inline-flex items-center rounded-full bg-surface leading-none font-semibold whitespace-nowrap text-encre tabular-nums ${week ? "text-[10px]" : "text-[11px]"} ${shape}`}
    >
      {dino && ghost && <span className={`${spot} shrink-0`} />}
      {dino && !ghost && (
        <Dino species={dino} slot={slot} humeur="content" className={`${spot} shrink-0`} />
      )}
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
 * pastille se dégrade comme les autres libellés (`useFit`): réduite, dino plus petit, heure
 * de début seule, puis omise (#138). Le dino ne manque que là où il reste moins de 12 px
 * une fois les horaires écrits (#143). Une bande trop basse même pour l'heure de début
 * (moins de 15,6 px) porte la forme compacte, sans contour ni marge verticale, d'au moins
 * 10 px de haut (#169).
 */
export default function FreeBand({ band, axis, week, dino, slot: slotKey }: FreeBandProps) {
  const { slot, box, fade } = band;
  const from = formatAxisMinutes(slot.from, axis);
  const hours = `${from} - ${formatAxisMinutes(slot.to, axis)}`;
  const size = week ? "text-[10px]" : "text-[11px]";
  const roomRef = useRef<HTMLSpanElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const plainRef = useRef<HTMLSpanElement>(null);
  const smallRef = useRef<HTMLSpanElement>(null);
  const startDinoRef = useRef<HTMLSpanElement>(null);
  const startRef = useRef<HTMLSpanElement>(null);
  const compactRef = useRef<HTMLSpanElement>(null);
  const compactStartRef = useRef<HTMLSpanElement>(null);
  const options = { enabled: band.pill, min: MIN_PILL_SIZE };
  const withDino = (enabled: boolean) => ({ ...options, enabled: enabled && !!dino });
  const large = useFit(roomRef, fullRef, withDino(band.largeDino));
  const small = useFit(roomRef, smallRef, withDino(band.dino));
  const plain = useFit(roomRef, plainRef, options);
  const startDino = useFit(roomRef, startDinoRef, withDino(band.dino));
  const start = useFit(roomRef, startRef, options);
  const compactOptions = { ...options, enabled: band.compact };
  const compact = useFit(roomRef, compactRef, compactOptions);
  const compactStart = useFit(roomRef, compactStartRef, compactOptions);
  const { form, style } = pickPillForm(
    {
      large: dino && band.largeDino ? large : null,
      small: dino ? small : null,
      plain,
      startDino: dino ? startDino : null,
      start,
      compact: band.compact ? compact : null,
      compactStart: band.compact ? compactStart : null,
    },
    { height: box.height, week },
  );
  // Largeur de la bande et de la pastille affichée, signalées à `dinoSpots` (D065), qui choisit
  // si les dinos de la bande se posent au-dessus et en dessous de la pastille ou à ses côtés.
  const shownRef = useRef<HTMLSpanElement>(null);
  const { report } = useContext(PillSizing);
  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!band.pill || !room || slotKey === undefined) return;
    const read = () =>
      report(slotKey, { room: room.offsetWidth, pill: shownRef.current?.offsetWidth ?? 0 });
    read();
    // Relue à chaque changement de taille, avant la peinture, pour que les dinos suivent.
    const observer = new ResizeObserver(() => flushSync(read));
    observer.observe(room);
    if (shownRef.current) observer.observe(shownRef.current);
    return () => observer.disconnect();
  }, [report, slotKey, band.pill, form]);
  const isCompact = form === "compact" || form === "compactStart";
  const withDinoForm = form === "large" || form === "small" || form === "startDino";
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
              ref={shownRef}
              text={
                form === "start" || form === "startDino" || form === "compactStart" ? from : hours
              }
              dino={withDinoForm ? dino : undefined}
              slot={slotKey}
              size={form === "large" ? "large" : "small"}
              week={week}
              compact={isCompact}
              style={style}
            />
          )}
          {/* Les formes mesurées hors du flux à leur taille prévue, quelle que soit celle affichée. */}
          <span ref={fullRef} data-measure aria-hidden="true" className={ghost}>
            {dino && band.largeDino && <Pill text={hours} dino={dino} week={week} ghost />}
          </span>
          <span ref={smallRef} data-measure aria-hidden="true" className={ghost}>
            {dino && <Pill text={hours} dino={dino} size="small" week={week} ghost />}
          </span>
          <span ref={plainRef} data-measure aria-hidden="true" className={ghost}>
            <Pill text={hours} week={week} ghost />
          </span>
          <span ref={startDinoRef} data-measure aria-hidden="true" className={ghost}>
            {dino && <Pill text={from} dino={dino} size="small" week={week} ghost />}
          </span>
          <span ref={startRef} data-measure aria-hidden="true" className={ghost}>
            <Pill text={from} week={week} ghost />
          </span>
          {band.compact && (
            <>
              <span ref={compactRef} data-measure aria-hidden="true" className={ghost}>
                <Pill text={hours} week={week} compact ghost />
              </span>
              <span ref={compactStartRef} data-measure aria-hidden="true" className={ghost}>
                <Pill text={from} week={week} compact ghost />
              </span>
            </>
          )}
        </span>
      )}
      <span className="sr-only">{`Créneau libre commun, ${hours}`}</span>
    </li>
  );
}
