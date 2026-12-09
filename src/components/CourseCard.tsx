import type { CardBox } from "../lib/dayLayout.ts";
import { formatTime } from "../lib/format.ts";
import type { Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires, puis la salle. */
export const SHOW_TIME_ABOVE = 44;
export const SHOW_ROOM_ABOVE = 64;

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;

export default function CourseCard({ course, box }: { course: Course; box: CardBox }) {
  const showTime = box.height > SHOW_TIME_ABOVE;
  const showRoom = showTime && box.height > SHOW_ROOM_ABOVE && course.room !== "";
  return (
    <li
      className={`absolute inset-x-0 flex flex-col gap-0.5 overflow-hidden leading-[1.2] rounded-md border-2 border-encre px-[7px] py-[5px] ${surfaces[course.classId]}`}
      style={{ top: box.top, height: box.height }}
    >
      <span className="line-clamp-2 shrink-0 text-[13px] font-bold">{course.title}</span>
      {showTime && (
        <span className="shrink-0 text-[11px] text-encre-douce">
          {`${formatTime(new Date(course.start))} - ${formatTime(new Date(course.end))}`}
        </span>
      )}
      {showRoom && <span className="shrink-0 font-mono text-[11px]">{course.room}</span>}
    </li>
  );
}
