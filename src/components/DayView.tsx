import { type CSSProperties, type Ref, useCallback, useLayoutEffect, useRef } from "react";
import {
  AXIS_FILL,
  type Axis,
  axisScale,
  courseStatus,
  coursesOn,
  layoutColumn,
  nowLineTop,
  periodsOn,
  revealBox,
} from "../lib/dayLayout.ts";
import { dinoSpots } from "../lib/dinoSpots.ts";
import type { Species } from "../lib/drawDinos.ts";
import { freeBands, freeBandsClass } from "../lib/freeSlots.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { useSwipe } from "../lib/useSwipe.ts";
import CourseCard, { PeriodRow } from "./CourseCard.tsx";
import DinoSpots from "./DinoSpots.tsx";
import { Dino } from "./Dinos.tsx";
import EmptyState from "./EmptyState.tsx";
import FreeBand from "./FreeBand.tsx";
import HourAxis from "./HourAxis.tsx";
import NowMarker from "./NowMarker.tsx";

interface DayViewProps {
  /** Date civile de Paris, AAAA-MM-JJ */
  date: string;
  courses: readonly Course[];
  now: Date;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
  /** Échelle de l'axe mesurée par App sur l'élément que lui passe `axisRef`, en px par minute */
  pxPerMinute: number;
  /** Heures couvertes par l'axe (axisFor) */
  axis: Axis;
  /** Reçoit l'axe, dont la hauteur fixée par le CSS donne l'échelle (useAxisHeight) */
  axisRef?: (axis: HTMLDivElement | null) => void;
  /** Glissement horizontal au doigt: 1 vers la gauche (jour suivant), -1 vers la droite. */
  onSwipe: (delta: -1 | 1) => void;
  /** Un jour existe dans ce sens: sinon, le jour glissé résiste et revient en place. */
  canSwipe: (delta: -1 | 1) => boolean;
  /** Conteneur de la vue, dont le jour suivant reprend l'opacité (D040) */
  ref?: Ref<HTMLDivElement>;
  /** Classes ajoutées au conteneur, comme l'animation d'arrivée du jour */
  className?: string;
  /** Styles du conteneur, comme l'opacité de départ de l'arrivée */
  style?: CSSProperties;
  /**
   * Ouverture de la vue: avant la première peinture, la page défile juste assez pour
   * montrer l'heure actuelle ou, à défaut, le premier cours (revealBox).
   */
  reveal?: boolean;
  /** Bandes des créneaux libres affichées (menu Réglages, D045) */
  freeBands?: boolean;
  /**
   * Dinos tirés pour les têtes de colonnes, les pastilles qui en portent un, les places libres
   * de l'axe (dinoSpots), le marqueur et l'état vide
   */
  dinos: {
    columns?: readonly [Species, Species];
    pills: readonly Species[];
    spots: readonly Species[];
    now?: Species;
    empty?: Species;
  };
}

/**
 * Colonnes des classes côte à côte sur l'axe du jour (gauche cyber, droite dev),
 * bandeaux des périodes au-dessus, bandes libres par-dessus, puis la ligne de l'heure
 * si `date` est aujourd'hui.
 */
export default function DayView({
  date,
  courses,
  now,
  onOpenCourse,
  pxPerMinute,
  axis,
  axisRef: onAxis,
  onSwipe,
  canSwipe,
  ref,
  className = "",
  style,
  reveal = false,
  freeBands: freeBandsShown = true,
  dinos,
}: DayViewProps) {
  const swipe = useSwipe(onSwipe, canSwipe);
  const columns = CLASSES.map((c) => {
    const own = coursesOn(courses, date, c.id);
    return { ...c, courses: own, placed: layoutColumn(own, pxPerMinute, axis) };
  });
  const periods = CLASSES.flatMap((c) => periodsOn(courses, date, c.id));
  const empty = periods.length === 0 && columns.every((c) => c.courses.length === 0);
  const bands = freeBands(courses, date, pxPerMinute, axis);
  const nowTop = nowLineTop(now, date, pxPerMinute, axis);
  const axisRef = useRef<HTMLDivElement>(null);
  const setAxis = useCallback(
    (axis: HTMLDivElement | null) => {
      axisRef.current = axis;
      onAxis?.(axis);
    },
    [onAxis],
  );
  // Une seule fois, au montage: ni la minute qui passe ni un nouveau choix de vue ne font
  // défiler la page. Seul un axe plus haut que l'écran (paysage) a de quoi défiler.
  const opening = useRef(reveal ? { columns, date, now, axis } : null);
  useLayoutEffect(() => {
    if (!opening.current || !axisRef.current) return;
    const { columns, date, now, axis } = opening.current;
    // Échelle relue sur l'axe: celle d'App n'est mesurée qu'après les effets de la vue.
    const { top: axisTop, height } = axisRef.current.getBoundingClientRect();
    const scale = axisScale(height, axis);
    const firstTops = columns.flatMap((c) =>
      layoutColumn(c.courses, scale, axis)
        .slice(0, 1)
        .map((p) => p.box.top),
    );
    const target = revealBox(
      nowLineTop(now, date, scale, axis),
      firstTops.length > 0 ? Math.min(...firstTops) : null,
      scale,
      axis,
    );
    if (!target) return;
    // Défilement calculé plutôt que scrollIntoView, qui déplacerait le point de départ de
    // Tab: le premier Tab doit rester sur l'en-tête.
    const below = axisTop + target.top + target.height - window.innerHeight;
    if (below > 0) {
      window.scrollBy({ top: Math.min(below, axisTop + target.top), behavior: "instant" });
    }
  }, []);
  // Un dino par pastille qui a la place d'en porter un, dans l'ordre des créneaux.
  const pillDinos = [...dinos.pills];
  return (
    // Le geste horizontal fait glisser le jour (useSwipe). Translation identité permanente: la
    // fin d'une arrivée ou d'un glissement ne change pas la mise en page. Colonne flexible:
    // l'axe, ou l'état vide, prend la hauteur que l'écran laisse.
    <div
      ref={ref}
      style={style}
      className={`flex w-full flex-1 translate-x-0 flex-col px-3 pb-3 ${className}`}
      {...swipe}
    >
      <div className="grid grid-cols-2 gap-2 pt-2 pb-1.5 pl-10">
        {CLASSES.map((c, i) => {
          const dino = dinos.columns?.[i];
          return (
            <h2
              key={c.id}
              id={`classe-${c.id}`}
              className="flex items-center gap-1.5 text-sm font-bold"
            >
              {dino && <Dino species={dino} humeur="content" className="size-[26px] shrink-0" />}
              {c.label}
            </h2>
          );
        })}
      </div>
      {periods.length > 0 && (
        // Bandeaux de journée entière en tête des colonnes, au-dessus de l'axe horaire, à 8 px
        // l'un de l'autre et de l'axe, comme deux cours.
        <PeriodRow periods={periods} now={now} onOpen={onOpenCourse} className="ml-10 gap-2 pb-2" />
      )}
      {empty ? (
        <EmptyState dino={dinos.empty} />
      ) : (
        <div ref={setAxis} className={AXIS_FILL}>
          <HourAxis axis={axis} pxPerMinute={pxPerMinute} nowTop={dinos.now ? nowTop : null} />

          {/* 8 px: l'ombre de 3 px d'une carte en cours et l'anneau de focus de 5 px
              n'atteignent pas l'autre colonne. Les cartes passent au-dessus des bandes libres:
              une carte relevée à sa hauteur minimale déborde sur la bande qui la suit (#115). */}
          <div className="absolute inset-y-0 right-0 left-10 z-[1] grid grid-cols-2 gap-2">
            {columns.map((c) => (
              <section key={c.id} aria-labelledby={`classe-${c.id}`} className="relative">
                {/* isolate: une carte au focus passe au-dessus de ses voisines, pas de la ligne de l'heure. */}
                <ol className="isolate">
                  {c.placed.map(({ course, box, lane, fade }) => (
                    <CourseCard
                      key={course.uid}
                      course={course}
                      box={box}
                      lane={lane}
                      fade={fade}
                      status={courseStatus(course, now)}
                      onOpen={onOpenCourse}
                    />
                  ))}
                </ol>
              </section>
            ))}
          </div>
          {bands.length > 0 && (
            <ul
              aria-label="Créneaux libres communs"
              className={`pointer-events-none absolute inset-y-0 right-0 left-10 ${freeBandsClass(freeBandsShown)}`}
            >
              {bands.map((band) => (
                <FreeBand
                  key={band.slot.from}
                  band={band}
                  axis={axis}
                  dino={band.dino ? pillDinos.shift() : undefined}
                />
              ))}
            </ul>
          )}
          <div className="pointer-events-none absolute inset-y-0 right-0 left-10">
            <DinoSpots
              spots={dinoSpots(courses, date, pxPerMinute, axis)}
              dinos={dinos.spots}
              max={140}
            />
          </div>
          {nowTop !== null && <NowMarker top={nowTop} now={now} dino={dinos.now} />}
        </div>
      )}
    </div>
  );
}
