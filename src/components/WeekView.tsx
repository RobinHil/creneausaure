import { useContext, useRef } from "react";
import {
  AXIS_FILL,
  type Axis,
  courseStatus,
  coursesOn,
  layoutColumn,
  nowLineTop,
  periodsOn,
} from "../lib/dayLayout.ts";
import { formatDayHead, formatDayTitle, formatShortDayHead } from "../lib/format.ts";
import { cardKey } from "../lib/cardRoom.ts";
import { SPOT_MAX, dinoSpots, pillKey } from "../lib/dinoSpots.ts";
import type { Mood } from "../lib/mood.ts";
import type { Species } from "../lib/drawDinos.ts";
import { freeBands, freeBandsClass } from "../lib/freeSlots.ts";
import type { ClassFilter } from "../lib/preferences.ts";
import { CLASSES, type ClassId, type Course, type SchoolClass } from "../lib/snapshot.ts";
import { useFit } from "../lib/useFit.ts";
import { useRefade } from "../lib/useRefade.ts";
import { parisDate } from "../lib/window.ts";
import { type Useless, filterUseless } from "../lib/uselessFilter.ts";
import ClassToggle, { SINGLE_PERIOD_ROW } from "./ClassToggle.tsx";
import CourseCard, { PeriodRow } from "./CourseCard.tsx";
import { Dino } from "./Dinos.tsx";
import DinoSpots from "./DinoSpots.tsx";
import FreeBand from "./FreeBand.tsx";
import HourAxis from "./HourAxis.tsx";
import NowMarker from "./NowMarker.tsx";
import { PillSizing } from "./pillSizes.ts";

interface WeekViewProps {
  /** Dates civiles de Paris affichées, du lundi au vendredi ou au samedi */
  days: readonly string[];
  courses: readonly Course[];
  now: Date;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
  /** Échelle de l'axe mesurée par App sur l'élément que lui passe `axisRef`, en px par minute */
  pxPerMinute: number;
  /** Heures couvertes par l'axe commun, d'après les cours de la semaine (axisFor) */
  axis: Axis;
  /** Reçoit l'axe, dont la hauteur fixée par le CSS donne l'échelle (useAxisHeight) */
  axisRef?: (axis: HTMLDivElement | null) => void;
  /** Dinos tirés pour la tête de chaque jour affiché, devant son nom */
  headDinos?: readonly Species[];
  /** Dinos tirés pour les têtes de classes de chaque jour affiché: Cyber puis Dev */
  classDinos?: readonly (readonly [Species, Species])[];
  /** Humeur du dino de la tête du jour courant (dayMood); les autres jours sont contents */
  todayMood?: Mood;
  /** Dinos tirés pour les pastilles qui en portent un, par jour affiché */
  pillDinos?: readonly (readonly Species[])[];
  /** Dinos tirés pour les places libres de l'axe (dinoSpots), par jour affiché */
  spotDinos?: readonly (readonly Species[])[];
  /** Dinos tristes des cartes qui ont la place d'en porter un, par clé de carte (cardKey) */
  cardDinos?: Readonly<Record<string, Species>>;
  /** Bandes des créneaux libres affichées (menu Réglages, D045) */
  freeBands?: boolean;
  /** Classe seule affichée, ou null pour les deux (D048) */
  classFilter?: ClassFilter;
  /** Bascule du filtre depuis la tête d'une classe, dans la tête de chaque jour */
  onToggleClass?: (id: ClassId) => void;
}

/**
 * Jours côte à côte sur l'axe commun de la semaine, qui prend la hauteur que l'écran laisse,
 * chacun avec Cyber à gauche et Dev à droite (ou la seule classe filtrée sur toute sa largeur),
 * ses bandes libres et, aujourd'hui, la ligne de l'heure; les bandeaux des périodes forment
 * une rangée sous les têtes de jours.
 */
export default function WeekView({
  days,
  courses,
  now,
  onOpenCourse,
  pxPerMinute,
  axis,
  axisRef,
  headDinos = [],
  classDinos = [],
  todayMood = "content",
  pillDinos = [],
  spotDinos = [],
  cardDinos = {},
  freeBands = true,
  classFilter = null,
  onToggleClass = () => {},
}: WeekViewProps) {
  const today = parisDate(now);
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  // Filtre mémorisé mais sans objet un jour (jour vide, mêmes cours): ce jour montre les deux
  // classes, têtes grisées, les autres jours gardent le filtre.
  const useless = days.map((date) => filterUseless(courses, date));
  const filters = days.map((_, i) => (useless[i] ? null : classFilter));
  const shown = filters.map((filter) => CLASSES.filter((c) => filter === null || c.id === filter));
  const periods = days.map((date, i) => shown[i]!.flatMap((c) => periodsOn(courses, date, c.id)));
  // Sous les têtes, la semaine arrive en fondu quand le filtre change (D048).
  const contentRef = useRef<HTMLDivElement>(null);
  useRefade(contentRef, filters.map((filter) => filter ?? "both").join());
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2">
        <span />
        <div className="grid gap-3" style={columns}>
          {days.map((date, i) => (
            <DayHead
              key={date}
              date={date}
              isToday={date === today}
              classFilter={filters[i]!}
              useless={useless[i]!}
              onToggleClass={onToggleClass}
              dino={headDinos[i]}
              classDinos={classDinos[i]}
              mood={date === today ? todayMood : "content"}
            />
          ))}
        </div>
      </div>
      <div ref={contentRef} className="flex flex-1 translate-x-0 flex-col gap-1.5">
        {periods.some((p) => p.length > 0) && (
          // Bandeaux de journée entière de chaque jour couvert, sous les têtes de jours, à 8 px
          // l'un de l'autre et de l'axe (2 px ici, 6 px d'écart de la colonne), comme deux cours.
          <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2 pb-0.5">
            <span />
            <div className="grid gap-3" style={columns}>
              {days.map((date, i) =>
                periods[i].length === 0 ? (
                  <span key={date} />
                ) : (
                  <PeriodRow
                    key={date}
                    periods={periods[i]}
                    now={now}
                    week
                    onOpen={onOpenCourse}
                    label={`Toute la journée, ${formatDayTitle(date)}`}
                    className={`content-start gap-2 ${filters[i] === null ? "" : SINGLE_PERIOD_ROW}`}
                  />
                ),
              )}
            </div>
          </div>
        )}
        <div ref={axisRef} className={AXIS_FILL}>
          <HourAxis axis={axis} pxPerMinute={pxPerMinute} />
          <div className="absolute inset-y-0 right-0 left-12 grid gap-3" style={columns}>
            {days.map((date, i) => (
              <Day
                key={date}
                pxPerMinute={pxPerMinute}
                axis={axis}
                pillDinos={pillDinos[i] ?? []}
                spotDinos={spotDinos[i] ?? []}
                cardDinos={cardDinos}
                freeBands={freeBands}
                classes={shown[i]!}
                date={date}
                courses={courses}
                now={now}
                isToday={date === today}
                onOpenCourse={onOpenCourse}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Dino devant le nom d'un jour: 0.9 fois sa taille, à 4 px de lui. */
const HEAD_DINO = { em: 0.9, gap: 4 };

/**
 * Tête d'un jour: "Mercredi 9", réduite si la colonne mesurée est trop étroite (panneau
 * ouvert, samedi en plus), abrégée en "Mer 9" seulement quand même la taille minimale
 * ne suffit pas.
 */
function DayHead({
  date,
  isToday,
  classFilter,
  useless,
  onToggleClass,
  dino,
  classDinos,
  mood,
}: {
  date: string;
  isToday: boolean;
  classFilter: ClassFilter;
  useless: Useless | null;
  onToggleClass: (id: ClassId) => void;
  dino?: Species;
  classDinos?: readonly [Species, Species];
  mood: Mood;
}) {
  const roomRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const fit = useFit(roomRef, fullRef, { adornment: HEAD_DINO });
  const font = "font-titre text-xl leading-none";
  return (
    <div
      ref={roomRef}
      className={`relative flex flex-col gap-1 overflow-x-clip rounded-lg px-1 py-1.5 ${isToday ? "bg-encre text-fond" : ""}`}
    >
      {/* Le jour est nommé par sa colonne (aria-label de la section). Le dino, décoratif,
          suit la taille du nom, et s'efface avant que le nom ne soit abrégé. */}
      <span
        aria-hidden="true"
        className={`${font} flex items-center gap-1 whitespace-nowrap`}
        style={fit.style}
      >
        {dino && !fit.short && !fit.bare && (
          <Dino
            species={dino}
            slot={`head:${date}`}
            humeur={mood}
            className="size-[0.9em] shrink-0"
          />
        )}
        {fit.short ? formatShortDayHead(date) : formatDayHead(date)}
      </span>
      {/* Forme complète hors du flux, mesurée sur une ligne quelle que soit la forme affichée;
          écrite par CSS pour rester hors du texte de la page. */}
      <span
        ref={fullRef}
        aria-hidden="true"
        data-text={formatDayHead(date)}
        className={`invisible absolute top-0 left-0 w-max whitespace-nowrap after:content-[attr(data-text)] ${font}`}
      />
      {/* Têtes de classes à bascule, dans chaque jour au-dessus de leurs sous-colonnes (D048). */}
      <div className="@container grid grid-cols-2 gap-2">
        {CLASSES.map((c, i) => (
          <ClassToggle
            key={c.id}
            schoolClass={c}
            filter={classFilter}
            onToggle={onToggleClass}
            useless={useless}
            dino={classDinos?.[i]}
            date={date}
            compact
            inverted={isToday}
          />
        ))}
      </div>
    </div>
  );
}

interface DayProps {
  date: string;
  courses: readonly Course[];
  now: Date;
  isToday: boolean;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
  pxPerMinute: number;
  axis: Axis;
  pillDinos: readonly Species[];
  spotDinos: readonly Species[];
  cardDinos: Readonly<Record<string, Species>>;
  freeBands: boolean;
  /** Classes affichées: les deux, ou la seule classe filtrée sur toute la largeur du jour */
  classes: readonly SchoolClass[];
}

function Day({
  date,
  courses,
  now,
  isToday,
  onOpenCourse,
  pxPerMinute,
  axis,
  pillDinos,
  spotDinos,
  cardDinos,
  freeBands: freeBandsShown,
  classes,
}: DayProps) {
  const { sizes } = useContext(PillSizing);
  const filter = classes.length === CLASSES.length ? null : classes[0]!.id;
  // Les bandes libres comparent les deux classes: rien à comparer avec une seule (D048).
  const bands =
    classes.length === CLASSES.length ? freeBands(courses, date, pxPerMinute, axis, true) : [];
  const dinos = [...pillDinos];
  const nowTop = nowLineTop(now, date, pxPerMinute, axis);
  return (
    <section
      aria-label={formatDayTitle(date)}
      aria-current={isToday ? "date" : undefined}
      className="relative"
    >
      {/* Sous-colonnes à 8 px, jours à 12 px: ombre et anneau de focus restent dans l'écart.
          Les cartes passent au-dessus des bandes libres, comme en vue jour (#115). */}
      <div
        className={`absolute inset-0 z-[1] grid gap-2 ${classes.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
      >
        {classes.map((c) => (
          <ol key={c.id} aria-label={c.label} className="relative isolate">
            {layoutColumn(coursesOn(courses, date, c.id), pxPerMinute, axis).map(
              ({ course, box, lane, fade }) => (
                <CourseCard
                  key={course.uid}
                  course={course}
                  box={box}
                  lane={lane}
                  fade={fade}
                  status={courseStatus(course, now)}
                  week
                  nowTop={nowTop}
                  slot={cardKey(date, course)}
                  dino={cardDinos[cardKey(date, course)]}
                  onOpen={onOpenCourse}
                />
              ),
            )}
          </ol>
        ))}
      </div>
      {bands.length > 0 && (
        <ul
          aria-label="Créneaux libres communs"
          className={`pointer-events-none absolute inset-0 ${freeBandsClass(freeBandsShown)}`}
        >
          {bands.map((band) => (
            <FreeBand
              key={band.slot.from}
              band={band}
              axis={axis}
              week
              dino={band.dino ? dinos.shift() : undefined}
              slot={pillKey(date, axis, band.slot.from)}
            />
          ))}
        </ul>
      )}
      <DinoSpots
        spots={dinoSpots(courses, date, pxPerMinute, axis, true, filter, sizes)}
        dinos={spotDinos}
        max={SPOT_MAX.week}
      />
      {nowTop !== null && <NowMarker top={nowTop} now={now} className="inset-x-0" />}
    </section>
  );
}
