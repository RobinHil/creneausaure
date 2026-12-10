import { type CardBox, type CourseStatus, courseStatus } from "../lib/dayLayout.ts";
import { ALL_DAY, formatCourseLabel, formatTimeRange, formatTitle } from "../lib/format.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";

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
          {compactExam && dim ? (
            <span className={dim}>{formatTitle(course)}</span>
          ) : (
            formatTitle(course)
          )}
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

/** Colonne de la classe dans la rangée des périodes: cyber à gauche, dev à droite. */
const periodColumns = ["col-start-1", "col-start-2"] as const;

interface PeriodCardProps {
  period: Course;
  /** Passée: estompée comme une carte de cours passée. */
  past: boolean;
  week?: boolean;
  onOpen: (course: Course, card: HTMLElement) => void;
}

/**
 * Bandeau d'une période (entreprise, férié...) en tête de la colonne de sa classe, sur
 * chaque jour couvert: fond pâle de la classe et contour encre comme une carte, 44 px de
 * haut pour la cible tactile, titre puis "toute la journée" à la place des horaires (titre
 * seul en vue semaine; le nom accessible garde "toute la journée").
 */
export function PeriodCard({ period, past, week, onOpen }: PeriodCardProps) {
  const dim = past ? PAST_CONTENT : "";
  const column = periodColumns[CLASSES.findIndex((c) => c.id === period.classId)];
  return (
    <li className={`${column} min-w-0`}>
      <button
        type="button"
        className={`flex h-11 w-full cursor-pointer flex-col justify-center gap-0.5 overflow-hidden rounded-md px-[7px] text-left leading-[1.2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose ${borders[past ? "past" : "upcoming"]} ${(past ? pastSurfaces : surfaces)[period.classId]}`}
        aria-label={formatCourseLabel(period)}
        onClick={(event) => onOpen(period, event.currentTarget)}
      >
        <span
          className={`${week ? "line-clamp-2 text-xs break-words hyphens-auto" : "truncate text-[13px]"} font-bold ${dim}`}
        >
          {formatTitle(period)}
        </span>{" "}
        {/* Les colonnes de la vue semaine n'ont la place que du titre, sur deux lignes. */}
        {!week && (
          <span
            className={`truncate text-[11px] ${past ? "text-encre" : "text-encre-douce"} ${dim}`}
          >
            {ALL_DAY}
          </span>
        )}
      </button>
    </li>
  );
}

interface PeriodRowProps {
  /** Périodes du jour, cyber puis dev */
  periods: readonly Course[];
  now: Date;
  week?: boolean;
  onOpen: (course: Course, card: HTMLElement) => void;
  label?: string;
  className?: string;
}

/**
 * Rangée des bandeaux de période au-dessus de l'axe horaire, une colonne par classe.
 * Placement dense: deux périodes d'une classe s'empilent sans décaler celle de l'autre.
 */
export function PeriodRow({ periods, now, week, onOpen, label, className = "" }: PeriodRowProps) {
  return (
    <ul aria-label={label} className={`grid grid-flow-row-dense grid-cols-2 ${className}`}>
      {periods.map((period) => (
        <PeriodCard
          key={`${period.classId}-${period.uid}`}
          period={period}
          past={courseStatus(period, now) === "past"}
          week={week}
          onOpen={onOpen}
        />
      ))}
    </ul>
  );
}
