import type { CardBox, CourseStatus } from "../lib/dayLayout.ts";
import { formatTime } from "../lib/format.ts";
import type { Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires, puis la salle. */
export const SHOW_TIME_ABOVE = 44;
export const SHOW_ROOM_ABOVE = 64;

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;

/** En cours: contour 3 px et ombre franche; passé: carte estompée, horaires en encre pour garder 4.5:1. */
const statuses = {
  current: "border-[3px] shadow-[3px_3px_0_var(--color-encre)]",
  past: "border-2 opacity-72",
  upcoming: "border-2",
} as const;

interface CourseCardProps {
  course: Course;
  box: CardBox;
  status: CourseStatus;
}

export default function CourseCard({ course, box, status }: CourseCardProps) {
  const showTime = box.height > SHOW_TIME_ABOVE;
  const showRoom = showTime && box.height > SHOW_ROOM_ABOVE && course.room !== "";
  return (
    <li
      className={`absolute inset-x-0 flex flex-col gap-0.5 overflow-hidden leading-[1.2] rounded-md border-encre px-[7px] py-[5px] ${statuses[status]} ${surfaces[course.classId]}`}
      aria-current={status === "current" ? "time" : undefined}
      style={{ top: box.top, height: box.height }}
    >
      <span className="line-clamp-2 shrink-0 text-[13px] font-bold">{course.title}</span>
      {showTime && (
        <span
          className={`shrink-0 text-[11px] ${status === "past" ? "text-encre" : "text-encre-douce"}`}
        >
          {`${formatTime(new Date(course.start))} - ${formatTime(new Date(course.end))}`}
        </span>
      )}
      {showRoom && <span className="shrink-0 font-mono text-[11px]">{course.room}</span>}
    </li>
  );
}
