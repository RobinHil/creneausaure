import {
  AXIS_END_HOUR,
  AXIS_HEIGHT,
  AXIS_START_HOUR,
  PX_PER_MINUTE,
  cardBox,
  coursesOn,
} from "../lib/dayLayout.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import CourseCard from "./CourseCard.tsx";

const hours = Array.from(
  { length: AXIS_END_HOUR - AXIS_START_HOUR + 1 },
  (_, i) => AXIS_START_HOUR + i,
);

interface DayViewProps {
  /** Date civile de Paris, AAAA-MM-JJ */
  date: string;
  courses: readonly Course[];
}

/** Colonnes des classes côte à côte sur l'axe 8:00-20:00 (gauche cyber, droite dev). */
export default function DayView({ date, courses }: DayViewProps) {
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
          {CLASSES.map((c) => (
            <section key={c.id} aria-labelledby={`classe-${c.id}`} className="relative">
              <ol>
                {coursesOn(courses, date, c.id).map((course) => {
                  const box = cardBox(course);
                  return box && <CourseCard key={course.uid} course={course} box={box} />;
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
