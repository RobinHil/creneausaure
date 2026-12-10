import {
  AXIS_HEIGHT,
  PX_PER_MINUTE,
  courseStatus,
  coursesOn,
  layoutColumn,
  nowLineTop,
  periodsOn,
} from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import { freeSlots, pillHasDino } from "../lib/freeSlots.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { useSwipe } from "../lib/useSwipe.ts";
import CourseCard, { PeriodRow } from "./CourseCard.tsx";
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
  /** Glissement horizontal au doigt: 1 vers la gauche (jour suivant), -1 vers la droite. */
  onSwipe: (delta: -1 | 1) => void;
  /** Classes ajoutées au conteneur, comme l'animation d'arrivée du jour */
  className?: string;
  /** Dinos tirés pour les têtes de colonnes, les pastilles qui en portent un, le marqueur et l'état vide */
  dinos: {
    columns?: readonly [Species, Species];
    pills: readonly Species[];
    now?: Species;
    empty?: Species;
  };
}

/**
 * Colonnes des classes côte à côte sur l'axe 8:00-20:00 (gauche cyber, droite dev),
 * bandeaux des périodes au-dessus, bandes libres par-dessus, puis la ligne de l'heure
 * si `date` est aujourd'hui.
 */
export default function DayView({
  date,
  courses,
  now,
  onOpenCourse,
  onSwipe,
  className = "",
  dinos,
}: DayViewProps) {
  const swipe = useSwipe(onSwipe);
  const columns = CLASSES.map((c) => ({ ...c, courses: coursesOn(courses, date, c.id) }));
  const periods = CLASSES.flatMap((c) => periodsOn(courses, date, c.id));
  const empty = periods.length === 0 && columns.every((c) => c.courses.length === 0);
  const slots = freeSlots(courses, date);
  const nowTop = nowLineTop(now, date);
  // Un dino par pastille qui a la place d'en porter un, dans l'ordre des créneaux.
  const pillDinos = [...dinos.pills];
  return (
    <div className={`px-3 pb-6 ${className}`} {...swipe}>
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
        // Bandeaux de journée entière en tête des colonnes, au-dessus de l'axe horaire.
        <PeriodRow
          periods={periods}
          now={now}
          onOpen={onOpenCourse}
          className="ml-10 gap-x-2 gap-y-1 pb-3"
        />
      )}
      {empty ? (
        <EmptyState dino={dinos.empty} />
      ) : (
        <div className="relative" style={{ height: AXIS_HEIGHT }}>
          <HourAxis pxPerMinute={PX_PER_MINUTE} nowTop={dinos.now ? nowTop : null} />
          {/* 8 px: l'ombre de 3 px d'une carte en cours et l'anneau de focus de 5 px
              n'atteignent pas l'autre colonne. */}
          <div className="absolute inset-y-0 right-0 left-10 grid grid-cols-2 gap-2">
            {columns.map((c) => (
              <section key={c.id} aria-labelledby={`classe-${c.id}`} className="relative">
                {/* isolate: une carte au focus passe au-dessus de ses voisines, pas de la ligne de l'heure. */}
                <ol className="isolate">
                  {layoutColumn(c.courses).map(({ course, box, lane }) => (
                    <CourseCard
                      key={course.uid}
                      course={course}
                      box={box}
                      lane={lane}
                      status={courseStatus(course, now)}
                      onOpen={onOpenCourse}
                    />
                  ))}
                </ol>
              </section>
            ))}
          </div>
          {slots.length > 0 && (
            <ul
              aria-label="Créneaux libres communs"
              className="pointer-events-none absolute inset-y-0 right-0 left-10"
            >
              {slots.map((slot) => (
                <FreeBand
                  key={slot.from}
                  slot={slot}
                  dino={pillHasDino(slot) ? pillDinos.shift() : undefined}
                />
              ))}
            </ul>
          )}
          {nowTop !== null && <NowMarker top={nowTop} now={now} dino={dinos.now} />}
        </div>
      )}
    </div>
  );
}
