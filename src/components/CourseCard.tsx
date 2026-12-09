import type { CardBox, CourseStatus } from "../lib/dayLayout.ts";
import { formatCourseLabel, formatTime } from "../lib/format.ts";
import type { Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires, puis la salle. */
export const SHOW_TIME_ABOVE = 44;
export const SHOW_ROOM_ABOVE = 64;

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;

/** En cours: contour 3 px et ombre franche; passé: carte estompée, horaires en encre pour garder 4.5:1. */
const borders = { current: "border-[3px]", past: "border-2", upcoming: "border-2" } as const;
const effects = {
  current: "shadow-[3px_3px_0_var(--color-encre)]",
  past: "opacity-72",
  upcoming: "",
} as const;

/** Un examen garde son contour tireté rose de 2 px quel que soit son état. */
const EXAM_BORDER = "border-2 border-dashed border-examen";

/** Pastille rose en haut de la carte; sur une carte trop courte, en tête de la ligne du titre. */
function ExamBadge({ className }: { className: string }) {
  return (
    <span
      className={`rounded-full bg-examen px-1.5 py-px text-[10px] font-bold text-examen-encre ${className}`}
    >
      Examen
    </span>
  );
}

interface CourseCardProps {
  course: Course;
  box: CardBox;
  status: CourseStatus;
}

export default function CourseCard({ course, box, status }: CourseCardProps) {
  const showTime = box.height > SHOW_TIME_ABOVE;
  const showRoom = showTime && box.height > SHOW_ROOM_ABOVE && course.room !== "";
  // Trop courte pour la pastille au-dessus du titre: elle passe en tête du titre, sur une ligne.
  const compactExam = course.isExam && !showTime;
  const border = course.isExam ? EXAM_BORDER : `${borders[status]} border-encre`;
  return (
    <li
      className={`absolute inset-x-0 flex flex-col gap-0.5 overflow-hidden leading-[1.2] rounded-md px-[7px] py-[5px] ${border} ${effects[status]} ${surfaces[course.classId]}`}
      aria-label={formatCourseLabel(course)}
      aria-current={status === "current" ? "time" : undefined}
      style={{ top: box.top, height: box.height }}
    >
      {course.isExam && showTime && <ExamBadge className="shrink-0 self-start" />}
      <span
        className={`shrink-0 text-[13px] font-bold ${compactExam ? "line-clamp-1" : "line-clamp-2"}`}
      >
        {compactExam && <ExamBadge className="mr-1 align-[1px]" />}
        {course.title}
      </span>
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
