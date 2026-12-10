import {
  WEEK_PX_PER_MINUTE,
  axisHeight,
  cardBox,
  courseStatus,
  coursesOn,
  nowLineTop,
  periodsOn,
} from "../lib/dayLayout.ts";
import { formatDayHead, formatDayTitle } from "../lib/format.ts";
import type { Species } from "../lib/drawDinos.ts";
import { freeSlots, pillHasDino } from "../lib/freeSlots.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { parisDate } from "../lib/window.ts";
import CourseCard, { PeriodRow } from "./CourseCard.tsx";
import FreeBand from "./FreeBand.tsx";
import HourAxis from "./HourAxis.tsx";
import NowMarker from "./NowMarker.tsx";

const WEEK_AXIS_HEIGHT = axisHeight(WEEK_PX_PER_MINUTE);

interface WeekViewProps {
  /** Dates civiles de Paris affichées, du lundi au vendredi ou au samedi */
  days: readonly string[];
  courses: readonly Course[];
  now: Date;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
  /** Dinos tirés pour les pastilles qui en portent un, par jour affiché */
  pillDinos?: readonly (readonly Species[])[];
}

/**
 * Jours côte à côte sur l'axe commun 8:00-20:00 à 0.98 px par minute, chacun avec
 * Cyber à gauche et Dev à droite, ses bandes libres et, aujourd'hui, la ligne de l'heure;
 * les bandeaux des périodes forment une rangée sous les têtes de jours.
 */
export default function WeekView({
  days,
  courses,
  now,
  onOpenCourse,
  pillDinos = [],
}: WeekViewProps) {
  const today = parisDate(now);
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const periods = days.map((date) => CLASSES.flatMap((c) => periodsOn(courses, date, c.id)));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2">
        <span />
        <div className="grid gap-3" style={columns}>
          {days.map((date) => (
            <div
              key={date}
              aria-hidden="true"
              className={`flex flex-col gap-1 rounded-lg px-1 py-1.5 ${date === today ? "bg-encre text-fond" : ""}`}
            >
              <span className="font-titre text-xl leading-none">{formatDayHead(date)}</span>
              <span className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                {CLASSES.map((c) => (
                  <span key={c.id}>{c.label}</span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
      {periods.some((p) => p.length > 0) && (
        // Bandeaux de journée entière de chaque jour couvert, sous les têtes de jours.
        <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2 pb-1.5">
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
                  className="content-start gap-x-2 gap-y-1"
                />
              ),
            )}
          </div>
        </div>
      )}
      <div className="relative" style={{ height: WEEK_AXIS_HEIGHT }}>
        <HourAxis pxPerMinute={WEEK_PX_PER_MINUTE} />
        <div className="absolute inset-y-0 right-0 left-12 grid gap-3" style={columns}>
          {days.map((date, i) => (
            <Day
              key={date}
              pillDinos={pillDinos[i] ?? []}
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
  );
}

interface DayProps {
  date: string;
  courses: readonly Course[];
  now: Date;
  isToday: boolean;
  onOpenCourse: (course: Course, card: HTMLElement) => void;
  pillDinos: readonly Species[];
}

function Day({ date, courses, now, isToday, onOpenCourse, pillDinos }: DayProps) {
  const slots = freeSlots(courses, date);
  const dinos = [...pillDinos];
  const nowTop = nowLineTop(now, date, WEEK_PX_PER_MINUTE);
  return (
    <section
      aria-label={formatDayTitle(date)}
      aria-current={isToday ? "date" : undefined}
      className="relative"
    >
      {/* Sous-colonnes à 8 px, jours à 12 px: ombre et anneau de focus restent dans l'écart. */}
      <div className="absolute inset-0 grid grid-cols-2 gap-2">
        {CLASSES.map((c) => (
          <ol key={c.id} aria-label={c.label} className="relative">
            {coursesOn(courses, date, c.id).map((course) => {
              const box = cardBox(course, WEEK_PX_PER_MINUTE);
              return (
                box && (
                  <CourseCard
                    key={course.uid}
                    course={course}
                    box={box}
                    status={courseStatus(course, now)}
                    week
                    onOpen={onOpenCourse}
                  />
                )
              );
            })}
          </ol>
        ))}
      </div>
      {slots.length > 0 && (
        <ul aria-label="Créneaux libres communs" className="pointer-events-none absolute inset-0">
          {slots.map((slot) => (
            <FreeBand
              key={slot.from}
              slot={slot}
              week
              dino={pillHasDino(slot, true) ? dinos.shift() : undefined}
            />
          ))}
        </ul>
      )}
      {nowTop !== null && <NowMarker top={nowTop} now={now} className="inset-x-0" />}
    </section>
  );
}
