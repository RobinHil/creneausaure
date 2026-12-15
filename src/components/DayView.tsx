import {
  type CSSProperties,
  type Ref,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from "react";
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
import { cardKey } from "../lib/cardRoom.ts";
import { SPOT_MAX, dinoSpots, pillKey } from "../lib/dinoSpots.ts";
import type { Species } from "../lib/drawDinos.ts";
import { freeBands, freeBandsClass } from "../lib/freeSlots.ts";
import type { ClassFilter } from "../lib/preferences.ts";
import { CLASSES, type ClassId, type Course } from "../lib/snapshot.ts";
import { useRefade } from "../lib/useRefade.ts";
import { useSwipe } from "../lib/useSwipe.ts";
import { filterUseless } from "../lib/uselessFilter.ts";
import ClassToggle, { SINGLE_PERIOD_ROW } from "./ClassToggle.tsx";
import CourseCard, { PeriodRow } from "./CourseCard.tsx";
import EmptyState from "./EmptyState.tsx";
import DinoSpots from "./DinoSpots.tsx";
import FreeBand from "./FreeBand.tsx";
import HourAxis from "./HourAxis.tsx";
import NowMarker from "./NowMarker.tsx";
import { PillSizing } from "./pillSizes.ts";

/** Colonnes des têtes: deux moitiés, ou la classe seule sur la place que laisse l'autre. */
const HEAD_COLUMNS = {
  both: "grid-cols-2",
  cyber: "grid-cols-[minmax(0,1fr)_auto]",
  dev: "grid-cols-[auto_minmax(0,1fr)]",
} as const;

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
  /** Classe seule affichée, ou null pour les deux (D048) */
  classFilter?: ClassFilter;
  /** Bascule du filtre depuis la tête d'une classe */
  onToggleClass?: (id: ClassId) => void;
  /**
   * Dinos tirés pour les têtes de colonnes, les pastilles qui en portent un, les places libres
   * de l'axe (dinoSpots), le marqueur et l'état vide
   */
  dinos: {
    columns?: readonly [Species?, Species?];
    pills: readonly Species[];
    spots: readonly Species[];
    now?: Species;
    empty?: Species;
    /** Dinos tristes des cartes qui ont la place d'en porter un, par clé de carte (cardKey) */
    cards: Readonly<Record<string, Species>>;
  };
}

/**
 * Colonnes des classes côte à côte sur l'axe du jour (gauche cyber, droite dev), ou la seule
 * classe filtrée sur toute la largeur, sous leurs têtes à bascule,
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
  classFilter: chosenFilter = null,
  onToggleClass = () => {},
  dinos,
}: DayViewProps) {
  const swipe = useSwipe(onSwipe, canSwipe);
  const { sizes } = useContext(PillSizing);
  // Filtre mémorisé mais sans objet ce jour-là: les deux classes, têtes grisées.
  const useless = filterUseless(courses, date);
  const classFilter = useless ? null : chosenFilter;
  // Filtre actif: la classe restante seule, sur toute la largeur (D048).
  const shown = CLASSES.filter((c) => classFilter === null || c.id === classFilter);
  const columns = shown.map((c) => {
    const own = coursesOn(courses, date, c.id);
    return { ...c, courses: own, placed: layoutColumn(own, pxPerMinute, axis) };
  });
  const periods = shown.flatMap((c) => periodsOn(courses, date, c.id));
  const empty = periods.length === 0 && columns.every((c) => c.courses.length === 0);
  // Les bandes libres comparent les deux classes: rien à comparer avec une seule.
  const bands = classFilter === null ? freeBands(courses, date, pxPerMinute, axis) : [];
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
  // Le contenu sous les têtes arrive en fondu quand le filtre change; les têtes gardent le focus.
  const contentRef = useRef<HTMLDivElement>(null);
  useRefade(contentRef, classFilter ?? "both");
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
      {/* Têtes de classes à bascule (D048): filtre actif, la classe seule s'élargit et
          l'autre se réduit à son contenu. */}
      <div
        className={`@container grid gap-2 pt-1.5 pb-1 pl-10 ${HEAD_COLUMNS[classFilter ?? "both"]}`}
      >
        {CLASSES.map((c, i) => (
          <ClassToggle
            key={c.id}
            schoolClass={c}
            filter={classFilter}
            onToggle={onToggleClass}
            useless={useless}
            dino={dinos.columns?.[i]}
          />
        ))}
      </div>
      <div ref={contentRef} className="flex flex-1 translate-x-0 flex-col">
        {periods.length > 0 && (
          // Bandeaux de journée entière en tête des colonnes, au-dessus de l'axe horaire, à 8 px
          // l'un de l'autre et de l'axe, comme deux cours.
          <PeriodRow
            periods={periods}
            now={now}
            onOpen={onOpenCourse}
            className={`ml-10 gap-2 pb-2 ${classFilter === null ? "" : SINGLE_PERIOD_ROW}`}
          />
        )}
        {empty ? (
          <EmptyState dino={dinos.empty} only={classFilter ?? undefined} />
        ) : (
          <div ref={setAxis} className={AXIS_FILL}>
            <HourAxis axis={axis} pxPerMinute={pxPerMinute} nowTop={dinos.now ? nowTop : null} />

            {/* 8 px: l'ombre de 3 px d'une carte en cours et l'anneau de focus de 5 px
              n'atteignent pas l'autre colonne. Les cartes passent au-dessus des bandes libres:
              une carte relevée à sa hauteur minimale déborde sur la bande qui la suit (#115). */}
            <div
              className={`absolute inset-y-0 right-0 left-10 z-[1] grid gap-2 ${columns.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
            >
              {columns.map((c) => (
                <section key={c.id} aria-labelledby={`classe-${c.id}`} className="relative">
                  {/* Titre pour les lecteurs d'écran: la tête visible est le bouton du filtre. */}
                  <h2 id={`classe-${c.id}`} className="sr-only">
                    {c.label}
                  </h2>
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
                        nowTop={nowTop}
                        slot={cardKey(date, course)}
                        dino={dinos.cards[cardKey(date, course)]}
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
                    slot={pillKey(date, axis, band.slot.from)}
                  />
                ))}
              </ul>
            )}
            <div className="pointer-events-none absolute inset-y-0 right-0 left-10">
              <DinoSpots
                spots={dinoSpots(courses, date, pxPerMinute, axis, false, classFilter, sizes)}
                dinos={dinos.spots}
                max={SPOT_MAX.day}
              />
            </div>
            {nowTop !== null && <NowMarker top={nowTop} now={now} dino={dinos.now} />}
          </div>
        )}
      </div>
    </div>
  );
}
