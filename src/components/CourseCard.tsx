import type { CardBox, CourseStatus } from "../lib/dayLayout.ts";
import { formatCourseLabel, formatTimeRange } from "../lib/format.ts";
import type { Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires, puis la salle. */
const SHOW_TIME_ABOVE = 44;
const SHOW_ROOM_ABOVE = 64;

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;
/** Fonds d'une carte passée, estompés comme à opacité 0.72. */
const pastSurfaces = { cyber: "bg-cyber-pale/72", dev: "bg-dev-pale/72" } as const;

/**
 * En cours: contour 3 px et ombre franche. Passé: fond, contour et texte estompés un à
 * un à 0.72 plutôt que la carte entière, pour que l'anneau de focus rose reste plein et
 * que la pastille Examen garde 5.2:1; horaires en encre pour garder 4.5:1. Un examen
 * garde son contour tireté rose de 2 px plein quel que soit son état: estompé, il
 * tomberait à 2.55:1 sur le fond clair, sous les 3:1 d'un contrôle.
 */
const borders = {
  current: "border-[3px] border-encre shadow-[3px_3px_0_var(--color-encre)]",
  past: "border-2 border-encre/72",
  upcoming: "border-2 border-encre",
} as const;
const examBorders = {
  current: "border-2 border-dashed border-examen shadow-[3px_3px_0_var(--color-encre)]",
  past: "border-2 border-dashed border-examen",
  upcoming: "border-2 border-dashed border-examen",
} as const;
const PAST_CONTENT = "opacity-72";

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
  const past = status === "past";
  const card = `${(course.isExam ? examBorders : borders)[status]} ${(past ? pastSurfaces : surfaces)[course.classId]}`;
  const dim = past ? PAST_CONTENT : "";
  return (
    <li className="absolute inset-x-0" style={{ top: box.top, height: box.height }}>
      <button
        type="button"
        className={`flex size-full cursor-pointer flex-col gap-0.5 overflow-hidden rounded-md px-[7px] py-[5px] text-left leading-[1.2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose ${card}`}
        aria-label={formatCourseLabel(course)}
        aria-current={status === "current" ? "time" : undefined}
        onClick={(event) => onOpen(course, event.currentTarget)}
      >
        {/* Espaces entre les lignes, sans effet en flex: le texte visible se lit mot à mot,
            comme le nom accessible qui le reprend (WCAG 2.5.3). */}
        {course.isExam && showTime && <ExamBadge className="shrink-0 self-start" />}{" "}
        <span
          className={`shrink-0 ${week ? "text-xs" : "text-[13px]"} font-bold break-words hyphens-auto ${compactExam ? "line-clamp-1" : `line-clamp-2 ${dim}`}`}
        >
          {compactExam && (
            <>
              <ExamBadge className="align-[1px]" />{" "}
            </>
          )}
          {compactExam && dim ? <span className={dim}>{course.title}</span> : course.title}
        </span>{" "}
        {showTime && (
          <span
            className={`shrink-0 text-[11px] ${past ? "text-encre" : "text-encre-douce"} ${dim}`}
          >
            {formatTimeRange(course)}
          </span>
        )}{" "}
        {showRoom && <span className={`shrink-0 font-mono text-[11px] ${dim}`}>{course.room}</span>}
      </button>
    </li>
  );
}
