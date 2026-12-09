import {
  AXIS_HEIGHT,
  PX_PER_MINUTE,
  cardBox,
  courseStatus,
  coursesOn,
  nowLineTop,
} from "../lib/dayLayout.ts";
import { freeSlots } from "../lib/freeSlots.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { useSwipe } from "../lib/useSwipe.ts";
import CourseCard from "./CourseCard.tsx";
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
}

/**
 * Colonnes des classes côte à côte sur l'axe 8:00-20:00 (gauche cyber, droite dev),
 * bandes libres par-dessus, puis la ligne de l'heure si `date` est aujourd'hui.
 */
export default function DayView({ date, courses, now, onOpenCourse, onSwipe }: DayViewProps) {
  const swipe = useSwipe(onSwipe);
  const columns = CLASSES.map((c) => ({ ...c, courses: coursesOn(courses, date, c.id) }));
  const empty = columns.every((c) => c.courses.length === 0);
  const slots = freeSlots(courses, date);
  const nowTop = nowLineTop(now, date);
  return (
    <div className="px-3 pb-6" {...swipe}>
      <div className="grid grid-cols-[34px_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 pt-2 pb-1.5">
        <span />
        {CLASSES.map((c) => (
          <h2 key={c.id} id={`classe-${c.id}`} className="text-sm font-bold">
            {c.label}
          </h2>
        ))}
      </div>
      {empty ? (
        <p
          className="flex items-center justify-center text-center text-sm text-encre-douce"
          style={{ height: AXIS_HEIGHT }}
        >
          Aucun cours ce jour-là.
        </p>
      ) : (
        <div className="relative" style={{ height: AXIS_HEIGHT }}>
          <HourAxis pxPerMinute={PX_PER_MINUTE} />
          <div className="absolute inset-y-0 right-0 left-10 grid grid-cols-2 gap-1.5">
            {columns.map((c) => (
              <section key={c.id} aria-labelledby={`classe-${c.id}`} className="relative">
                <ol>
                  {c.courses.map((course) => {
                    const box = cardBox(course);
                    return (
                      box && (
                        <CourseCard
                          key={course.uid}
                          course={course}
                          box={box}
                          status={courseStatus(course, now)}
                          onOpen={onOpenCourse}
                        />
                      )
                    );
                  })}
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
                <FreeBand key={slot.from} slot={slot} />
              ))}
            </ul>
          )}
          {nowTop !== null && <NowMarker top={nowTop} now={now} />}
        </div>
      )}
    </div>
  );
}
