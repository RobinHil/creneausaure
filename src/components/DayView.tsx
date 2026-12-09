import {
  AXIS_END_HOUR,
  AXIS_HEIGHT,
  AXIS_START_HOUR,
  PX_PER_MINUTE,
  cardBox,
  courseStatus,
  coursesOn,
  nowLineTop,
} from "../lib/dayLayout.ts";
import { freeSlots } from "../lib/freeSlots.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import CourseCard from "./CourseCard.tsx";
import FreeBand from "./FreeBand.tsx";
import NowMarker from "./NowMarker.tsx";

const hours = Array.from(
  { length: AXIS_END_HOUR - AXIS_START_HOUR + 1 },
  (_, i) => AXIS_START_HOUR + i,
);

interface DayViewProps {
  /** Date civile de Paris, AAAA-MM-JJ */
  date: string;
  courses: readonly Course[];
  now: Date;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
}

/**
 * Colonnes des classes côte à côte sur l'axe 8:00-20:00 (gauche cyber, droite dev),
 * bandes libres par-dessus, puis la ligne de l'heure si `date` est aujourd'hui.
 */
export default function DayView({ date, courses, now, onOpenCourse }: DayViewProps) {
  const columns = CLASSES.map((c) => ({ ...c, courses: coursesOn(courses, date, c.id) }));
  const empty = columns.every((c) => c.courses.length === 0);
  const slots = freeSlots(courses, date);
  const nowTop = nowLineTop(now, date);
  return (
    <div className="px-3 pb-6">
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
          {hours.map((hour) => {
            const top = Math.round((hour - AXIS_START_HOUR) * 60 * PX_PER_MINUTE);
            return (
              <div key={hour} aria-hidden="true">
                <span
                  className="absolute left-0 w-[30px] text-right text-[10px] text-encre-douce"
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
          })}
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
