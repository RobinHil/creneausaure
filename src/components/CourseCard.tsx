import { type CardBox, type CourseStatus, type Lane, courseStatus } from "../lib/dayLayout.ts";
import {
  ALL_DAY,
  ONLINE,
  activityBadge,
  formatCourseLabel,
  formatTimeRange,
  formatTitle,
} from "../lib/format.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";

/** Hauteurs au-delà desquelles la carte affiche les horaires (et le type), puis le lieu. */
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
/** Cours parallèle d'une voie impaire: contour pointillé, deux voies voisines ne se ressemblent pas. */
const parallelBorders = {
  current: "border-[3px] border-dotted border-encre shadow-[3px_3px_0_var(--color-encre)]",
  past: "border-2 border-dotted border-encre/72",
  upcoming: "border-2 border-dotted border-encre",
} as const;
const PAST_CONTENT = "opacity-72";

/**
 * Titre d'une carte étroite, écrit à la verticale de haut en bas sur une ligne pour tenir
 * dans la hauteur de la carte: jamais coupé, points de suspension s'il dépasse.
 */
function NarrowTitle({ title, className }: { title: string; className: string }) {
  return (
    <span
      className={`min-h-0 flex-1 self-start truncate text-xs font-bold [writing-mode:vertical-rl] hyphens-none ${className}`}
    >
      {title}
    </span>
  );
}

/**
 * Écart entre deux cours parallèles d'une colonne, plus serré qu'entre deux colonnes pour
 * laisser sa largeur au titre: l'ombre de 3 px d'un cours en cours n'atteint pas le voisin.
 */
const LANE_GAP = 4;

/** Largeur et décalage d'une voie dans la colonne, l'écart retiré entre deux voies. */
function laneStyle({ index, count }: Lane) {
  if (count === 1) return {};
  return {
    left: `calc((100% + ${LANE_GAP}px) * ${index / count})`,
    width: `calc((100% + ${LANE_GAP}px) / ${count} - ${LANE_GAP}px)`,
  };
}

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

/** Type d'activité ("TD", "TP noté") en tête du titre: contour fin, sans couleur propre. */
function ActivityBadge({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-encre px-[5px] align-[1px] text-[10px] font-bold whitespace-nowrap hyphens-none">
      {children}
    </span>
  );
}

/** Caméra Lucide (video) de 12 px devant "Distanciel": le texte porte l'information. */
function OnlineIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
    </svg>
  );
}

interface CourseCardProps {
  course: Course;
  box: CardBox;
  status: CourseStatus;
  /** Voie parmi les cours parallèles de la colonne; toute la largeur par défaut. */
  lane?: Lane;
  /** Titre en 13 px en vue jour, 12 px dans les colonnes plus étroites de la vue semaine. */
  week?: boolean;
  /** Reçoit la carte pour lui rendre le focus à la fermeture du détail. */
  onOpen: (course: Course, card: HTMLElement) => void;
}

export default function CourseCard({
  course,
  box,
  status,
  lane = { index: 0, count: 1 },
  week,
  onOpen,
}: CourseCardProps) {
  // Cours parallèle d'une sous-colonne de la vue semaine: trop étroit pour les horaires et
  // les pastilles, son titre court à la verticale; le détail donne le reste.
  const narrow = week === true && lane.count > 1;
  const showTime = !narrow && box.height > SHOW_TIME_ABOVE;
  const showPlace =
    showTime && box.height > SHOW_ROOM_ABOVE && (course.online || course.rooms.length > 0);
  // La pastille de type suit l'examen: seulement quand la carte a la place des horaires.
  const activity = showTime ? activityBadge(course) : "";
  // Trop courte pour la pastille au-dessus du titre: elle passe en tête du titre, sur une ligne.
  const compactExam = course.isExam && !showTime && !narrow;
  // Cours parallèle en vue jour: une ligne qui ne tient pas en entier passe dans une colonne
  // suivante, hors de la carte et de son padding (écart de 16 px), plutôt que tranchée en bas.
  const wrap = lane.count > 1 && !narrow ? "flex-wrap content-start gap-x-4" : "";
  const past = status === "past";
  // Un examen garde son contour tireté rose; un cours d'une voie impaire passe en pointillé.
  const contour = course.isExam ? examBorders : lane.index % 2 === 1 ? parallelBorders : borders;
  const card = `${contour[status]} ${(past ? pastSurfaces : surfaces)[course.classId]}`;
  const dim = past ? PAST_CONTENT : "";
  return (
    // Cours parallèle au focus: au-dessus de ses voisins, l'anneau de 5 px débordant l'écart de 4 px.
    <li
      className={lane.count > 1 ? "absolute focus-within:z-10" : "absolute inset-x-0"}
      style={{ top: box.top, height: box.height, ...laneStyle(lane) }}
    >
      <button
        type="button"
        className={`flex size-full cursor-pointer flex-col ${wrap} gap-0.5 overflow-hidden rounded-md ${narrow ? "px-1" : "px-[7px]"} py-[5px] text-left leading-[1.2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose ${card}`}
        aria-label={formatCourseLabel(course, { activity: showTime })}
        aria-current={status === "current" ? "time" : undefined}
        onClick={(event) => onOpen(course, event.currentTarget)}
      >
        {/* Espaces entre les lignes, sans effet en flex: le texte visible se lit mot à mot,
            comme le nom accessible qui le reprend (WCAG 2.5.3). */}
        {course.isExam && showTime && <ExamBadge className="shrink-0 self-start" />}{" "}
        {narrow ? (
          <NarrowTitle title={formatTitle(course)} className={dim} />
        ) : (
          <span
            className={`w-full shrink-0 ${week ? "text-xs" : "text-[13px]"} font-bold break-words hyphens-auto ${compactExam ? "line-clamp-1" : `line-clamp-2 ${dim}`}`}
          >
            {compactExam && (
              <>
                <ExamBadge className="align-[1px]" />{" "}
              </>
            )}
            {activity && (
              <>
                <ActivityBadge>{activity}</ActivityBadge>{" "}
              </>
            )}
            {compactExam && dim ? (
              <span className={dim}>{formatTitle(course)}</span>
            ) : (
              formatTitle(course)
            )}
          </span>
        )}{" "}
        {showTime && (
          <span
            className={`shrink-0 text-[11px] ${past ? "text-encre" : "text-encre-douce"} ${dim}`}
          >
            {formatTimeRange(course)}
          </span>
        )}{" "}
        {showPlace &&
          (course.online ? (
            <span className={`flex shrink-0 items-center gap-1 text-[11px] font-bold ${dim}`}>
              <OnlineIcon />
              {/* Colonnes étroites de la vue semaine: points de suspension plutôt qu'un mot coupé. */}
              <span className="truncate">{ONLINE}</span>
            </span>
          ) : (
            <span className={`shrink-0 truncate font-mono text-[11px] ${dim}`}>
              {course.rooms.join(", ")}
            </span>
          ))}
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
