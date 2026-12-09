import type { CardBox, CourseStatus } from "../lib/dayLayout.ts";
import { formatCourseLabel, formatTimeRange } from "../lib/format.ts";
import type { Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires, puis la salle. */
export const SHOW_TIME_ABOVE = 44;
export const SHOW_ROOM_ABOVE = 64;

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;
/** Fonds d'un examen passé, estompés comme une carte à opacité 0.72. */
const pastExamSurfaces = { cyber: "bg-cyber-pale/72", dev: "bg-dev-pale/72" } as const;

/** En cours: contour 3 px et ombre franche; passé: carte estompée, horaires en encre pour garder 4.5:1. */
const borders = { current: "border-[3px]", past: "border-2", upcoming: "border-2" } as const;
const effects = {
  current: "shadow-[3px_3px_0_var(--color-encre)]",
  past: "opacity-72",
  upcoming: "",
} as const;

/**
 * Un examen garde son contour tireté rose de 2 px quel que soit son état. Passé,
 * fond, contour et texte sont estompés un à un pour que la pastille reste à 5.2:1.
 */
const EXAM_BORDER = "border-2 border-dashed";
const PAST_EXAM = { border: "border-examen/72", content: "opacity-72" } as const;

/** Pastille rose en haut de la carte; sur une carte trop courte, en tête de la ligne du titre. */
function ExamBadge({ className }: { className: string }) {
  return (
    <span
      className={`rounded-full bg-examen px-1.5 py-px text-[10px] font-bold whitespace-nowrap text-examen-encre hyphens-none ${className}`}
    >
      Examen
    </span>
  );
}

interface CourseCardProps {
  course: Course;
  box: CardBox;
  status: CourseStatus;
  /** Titre en 13 px en vue jour, 12 px dans les colonnes plus étroites de la vue semaine. */
  week?: boolean;
  /** Reçoit la carte pour lui rendre le focus à la fermeture du détail. */
  onOpen: (course: Course, card: HTMLElement) => void;
}

export default function CourseCard({ course, box, status, week, onOpen }: CourseCardProps) {
  const showTime = box.height > SHOW_TIME_ABOVE;
  const showRoom = showTime && box.height > SHOW_ROOM_ABOVE && course.room !== "";
  // Trop courte pour la pastille au-dessus du titre: elle passe en tête du titre, sur une ligne.
  const compactExam = course.isExam && !showTime;
  const pastExam = course.isExam && status === "past";
  const card = !course.isExam
    ? `${borders[status]} border-encre ${effects[status]} ${surfaces[course.classId]}`
    : pastExam
      ? `${EXAM_BORDER} ${PAST_EXAM.border} ${pastExamSurfaces[course.classId]}`
      : `${EXAM_BORDER} border-examen ${effects[status]} ${surfaces[course.classId]}`;
  const dim = pastExam ? PAST_EXAM.content : "";
  return (
    <li className="absolute inset-x-0" style={{ top: box.top, height: box.height }}>
      <button
        type="button"
        className={`flex size-full cursor-pointer flex-col gap-0.5 overflow-hidden rounded-md px-[7px] py-[5px] text-left leading-[1.2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose ${card}`}
        aria-label={formatCourseLabel(course)}
        aria-current={status === "current" ? "time" : undefined}
        onClick={(event) => onOpen(course, event.currentTarget)}
      >
        {course.isExam && showTime && <ExamBadge className="shrink-0 self-start" />}
        <span
          className={`shrink-0 ${week ? "text-xs" : "text-[13px]"} font-bold break-words hyphens-auto ${compactExam ? "line-clamp-1" : `line-clamp-2 ${dim}`}`}
        >
          {compactExam && <ExamBadge className="mr-1 align-[1px]" />}
          {compactExam && dim ? <span className={dim}>{course.title}</span> : course.title}
        </span>
        {showTime && (
          <span
            className={`shrink-0 text-[11px] ${status === "past" ? "text-encre" : "text-encre-douce"} ${dim}`}
          >
            {formatTimeRange(course)}
          </span>
        )}
        {showRoom && <span className={`shrink-0 font-mono text-[11px] ${dim}`}>{course.room}</span>}
      </button>
    </li>
  );
}
