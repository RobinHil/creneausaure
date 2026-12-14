import {
  Fragment,
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useRef,
} from "react";
import { shortestTitle, useCardLayout } from "../lib/cardLayout.ts";
import { MAX_ROOM, useCardRoom } from "../lib/cardRoom.ts";
import {
  type CardBox,
  type CourseStatus,
  type Fade,
  type Lane,
  courseStatus,
  fadeStyle,
} from "../lib/dayLayout.ts";
import {
  ALL_DAY,
  ONLINE,
  activityBadge,
  formatCourseLabel,
  formatTime,
  formatTimeRange,
  formatTitle,
} from "../lib/format.ts";
import { examLabel } from "../lib/exam.ts";
import { useOtherClasses } from "../lib/sharedCourses.ts";
import type { Species } from "../lib/drawDinos.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { CardRooms } from "./cardRooms.ts";
import { Dino } from "./Dinos.tsx";

const surfaces = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;
/** Fonds d'une carte passée, estompés comme à opacité 0.72. */
const pastSurfaces = { cyber: "bg-cyber-pale/72", dev: "bg-dev-pale/72" } as const;

/**
 * En cours: contour 3 px et ombre franche. Passé: fond, contour et texte estompés un à
 * un à 0.72 plutôt que la carte entière, pour que l'anneau de focus rose reste plein et
 * que l'étiquette d'examen garde son contraste; horaires en encre pour garder 4.5:1. Un
 * examen garde son contour tireté rouge de 2 px plein quel que soit son état: estompé, il
 * passerait sous les 3:1 d'un contrôle.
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
/** Paddings vertical et horizontal choisis par `cardLayout`, en px. */
const paddingsY: Record<number, string> = { 5: "py-[5px]", 2: "py-0.5", 0: "py-0" };
const paddingsX: Record<number, string> = { 7: "px-[7px]", 4: "px-1", 2: "px-0.5", 0: "px-0" };
/** Taille des horaires choisie par `cardLayout`, en px. */
const timeSizes: Record<number, string> = { 11: "text-[11px]", 10: "text-[10px]" };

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

const EXAM_BADGE = "rounded-full bg-examen px-1.5 py-px text-[10px] font-bold whitespace-nowrap";

/**
 * Étiquette rouge de l'examen ("Partiel", "TP noté"), ou sa forme courte ("Part."): en
 * haut de la carte, en tête du titre ou devant les horaires. À la verticale, son padding
 * passe sur l'axe du texte, pour garder la longueur mesurée à l'horizontale.
 */
function ExamBadge({
  text,
  vertical = false,
  tight = false,
  className = "",
}: {
  text: string;
  vertical?: boolean;
  /** Ligne serrée des plus petites cartes: interligne 1, 12 px de haut. */
  tight?: boolean;
  className?: string;
}) {
  const shape = vertical
    ? "rounded-full bg-examen px-px py-1.5 text-[10px] font-bold whitespace-nowrap"
    : EXAM_BADGE;
  return (
    <span
      className={`${shape} ${tight ? "leading-none" : "leading-[1.2]"} text-examen-encre hyphens-none ${className}`}
    >
      {text}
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

/**
 * Texte posé sur une ligne hors du flux, pour mesurer la place qu'il prendrait; écrit par
 * CSS pour rester hors du texte de la page, comme le nom du jour (D023).
 */
function Measure({
  ref,
  text,
  className,
}: {
  ref: RefObject<HTMLSpanElement | null>;
  text: string;
  className: string;
}) {
  return (
    <span
      ref={ref}
      data-text={text}
      className={`invisible absolute top-0 left-0 w-max whitespace-nowrap after:content-[attr(data-text)] ${className}`}
    />
  );
}

/** Taille des marques des cas particuliers et écart entre deux marques, en px. */
const MARKER_SIZE = 11;
const MARKER_SPACING = 2;

/** Icône Lucide de 11 px, en currentColor; le nom accessible de la carte porte l'information. */
function MarkerIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width={MARKER_SIZE}
      height={MARKER_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

/** Caméra (video): cours en distanciel. */
const onlineMarker = (
  <MarkerIcon>
    <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
    <rect x="2" y="6" width="14" height="12" rx="2" />
  </MarkerIcon>
);

/** Deux personnes (users): cours commun à plusieurs classes. */
const sharedMarker = (
  <MarkerIcon>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </MarkerIcon>
);

const NO_FADE: Fade = { top: 0, bottom: 0 };

interface CourseCardProps {
  course: Course;
  box: CardBox;
  status: CourseStatus;
  /** Voie parmi les cours parallèles de la colonne; toute la largeur par défaut. */
  lane?: Lane;
  /** Titre en 13 px en vue jour, 12 px dans les colonnes plus étroites de la vue semaine. */
  week?: boolean;
  /** Estompage vers la borne de l'axe qui rogne le cours; aucun par défaut. */
  fade?: Fade;
  /** Ligne de l'heure actuelle sur l'axe, en px depuis son haut, si elle est de ce jour. */
  nowTop?: number | null;
  /** Clé de la carte (`cardKey`): son dino triste et sa place libre se retrouvent par elle. */
  slot?: string;
  /** Dino triste tiré pour la carte, posé là où son texte laisse la place (D050). */
  dino?: Species;
  /** Reçoit la carte pour lui rendre le focus à la fermeture du détail. */
  onOpen: (course: Course, card: HTMLElement) => void;
}

export default function CourseCard({
  course,
  box,
  status,
  lane = { index: 0, count: 1 },
  week = false,
  fade = NO_FADE,
  nowTop = null,
  slot,
  dino,
  onOpen,
}: CourseCardProps) {
  const refs = {
    card: useRef<HTMLButtonElement>(null),
    title: useRef<HTMLSpanElement>(null),
    range: useRef<HTMLSpanElement>(null),
    split: useRef<HTMLSpanElement>(null),
    start: useRef<HTMLSpanElement>(null),
    titleLine: useRef<HTMLSpanElement>(null),
    titleMin: useRef<HTMLSpanElement>(null),
    titleMinSmall: useRef<HTMLSpanElement>(null),
    startSmall: useRef<HTMLSpanElement>(null),
    badge: useRef<HTMLSpanElement>(null),
    badgeShort: useRef<HTMLSpanElement>(null),
  };
  const exam = examLabel(course);
  const others = useOtherClasses(course);
  // Marques discrètes des cas particuliers, à la suite des horaires: distanciel, cours commun.
  const markers = [
    course.online && <Fragment key="online">{onlineMarker}</Fragment>,
    others.length > 0 && <Fragment key="shared">{sharedMarker}</Fragment>,
  ].filter((marker) => marker !== false);
  const border = status === "current" && !exam ? 3 : 2;
  const layout = useCardLayout(refs, {
    // Le texte se dispose hors de l'estompage, où il garde tout son contraste.
    height: box.height - fade.top - fade.bottom,
    border,
    // Cours parallèle d'une sous-colonne de la vue semaine: trop étroit pour écrire à
    // l'horizontale, titre et horaires y courent à la verticale; le détail donne le reste.
    narrow: week && lane.count > 1,
    week,
    exam: exam !== null,
    markerWidth: markers.length
      ? markers.length * MARKER_SIZE + (markers.length - 1) * MARKER_SPACING
      : 0,
  });
  // Le dino prend la place que le texte, disposé ci-dessus, laisse libre; il ne le change jamais.
  const room = useCardRoom(refs, {
    border,
    fadeTop: fade.top,
    fadeBottom: fade.bottom,
    max: MAX_ROOM[week ? "week" : "day"],
    // La ligne de l'heure passe par-dessus la carte qu'elle traverse: le dino s'en écarte.
    nowTop:
      nowTop !== null && nowTop >= box.top && nowTop < box.top + box.height
        ? nowTop - box.top
        : null,
  });
  const report = useContext(CardRooms);
  const hasRoom = room !== null;
  useLayoutEffect(() => {
    if (slot !== undefined) report(slot, hasRoom);
  }, [report, slot, hasRoom]);
  const { vertical } = layout;
  const stack = layout.mode === "stack" && !vertical;
  const compact = layout.mode === "compact";
  const title = formatTitle(course);
  const titleMin = shortestTitle(title);
  const startTime = formatTime(new Date(course.start));
  const range = formatTimeRange(course);
  const time = {
    range,
    split: `${startTime} -\n${formatTime(new Date(course.end))}`,
    start: startTime,
    none: "",
  }[layout.time];
  // La pastille de type n'a sa place que sur une carte empilée.
  const activity = stack ? activityBadge(course) : "";
  const showPlace = stack && (course.online || course.rooms.length > 0);
  // Interligne 1.2 des cartes: text-xs imposerait le sien, de 16 px.
  const titleSize = week ? "text-xs leading-[1.2]" : "text-[13px]";
  const past = status === "past";
  // Un examen garde son contour tireté rouge; un cours d'une voie impaire passe en pointillé.
  const contour = exam ? examBorders : lane.index % 2 === 1 ? parallelBorders : borders;
  const card = `${contour[status]} ${(past ? pastSurfaces : surfaces)[course.classId]}`;
  const dim = past ? PAST_CONTENT : "";
  const timeColor = `${past ? "text-encre" : "text-encre-douce"} ${dim}`;
  // Empilée: une ligne qui ne tient pas en entier (la salle) passe dans une colonne suivante,
  // hors de la carte et de son padding (écart de 16 px), plutôt que tranchée en bas. À la
  // verticale, les colonnes partent de la droite, début des lignes en vertical-rl, comme le
  // texte horizontal part du haut de la carte.
  const flow = vertical
    ? "items-end"
    : stack
      ? "flex-wrap content-start gap-x-4 gap-y-0.5"
      : "justify-center";
  const badgeText = exam ? (layout.badgeShort ? exam.short : exam.label) : "";
  const markerIcons = layout.markers && markers.length > 0 && (
    <span className={`flex shrink-0 items-center gap-0.5 ${timeColor}`}>{markers}</span>
  );
  const timeLine = time && (
    <span
      className={`shrink-0 ${timeSizes[layout.timeSize]} whitespace-pre ${compact ? "leading-[9px]" : ""} ${timeColor}`}
    >
      {time}
    </span>
  );
  // Étiquette devant les horaires et marques à leur suite, sur la même ligne.
  const badgeBeforeTime = layout.examBadge === "time" && !vertical;
  const timeText =
    timeLine && (badgeBeforeTime || markerIcons) ? (
      <span className="flex shrink-0 items-center gap-1">
        {badgeBeforeTime && <ExamBadge text={badgeText} className="shrink-0" />} {timeLine}
        {markerIcons}
      </span>
    ) : (
      timeLine
    );
  const compactTitle = (
    <span
      ref={refs.title}
      className={`-my-0.5 min-w-0 truncate py-0.5 ${layout.titleSmall ? "text-[10px]" : week ? "text-xs" : "text-[13px]"} leading-none font-bold hyphens-none ${dim}`}
    >
      {title}
    </span>
  );
  const faded = fadeStyle(fade);
  // Le masque d'une carte estompée effacerait son anneau de focus: la ligne le porte, entier.
  const ring = faded
    ? "focus-visible:outline-none"
    : "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose";
  return (
    // Cours parallèle au focus: au-dessus de ses voisins, l'anneau de 5 px débordant l'écart de 4 px.
    <li
      className={[
        lane.count > 1 ? "absolute focus-within:z-10" : "absolute inset-x-0",
        faded &&
          "rounded-md has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-rose",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ top: box.top, height: box.height, ...laneStyle(lane) }}
    >
      <button
        ref={refs.card}
        type="button"
        className={`relative flex size-full cursor-pointer flex-col ${flow} ${paddingsY[layout.paddingY]} ${paddingsX[layout.paddingX]} overflow-hidden rounded-md text-left leading-[1.2] ${ring} ${card}`}
        style={
          faded && {
            ...faded,
            // Le texte commence et finit hors de l'estompage.
            paddingTop: layout.paddingY + fade.top,
            paddingBottom: layout.paddingY + fade.bottom,
          }
        }
        aria-label={formatCourseLabel(course, { activity: activity !== "", others })}
        aria-current={status === "current" ? "time" : undefined}
        onClick={(event) => onOpen(course, event.currentTarget)}
      >
        {room && dino && (
          // Hors du flux, sous le texte, que le dino n'atteint pas: la place est mesurée sans lui.
          <span
            aria-hidden="true"
            data-dino
            className={`pointer-events-none absolute ${dim}`}
            style={{
              left: room.left - border,
              top: room.top - border,
              width: room.size,
              height: room.size,
            }}
          >
            <Dino species={dino} slot={slot} humeur="triste" className="size-full" />
          </span>
        )}
        <Measure ref={refs.range} text={range} className="text-[11px]" />
        <Measure ref={refs.split} text={`${startTime} -`} className="text-[11px]" />
        <Measure ref={refs.start} text={startTime} className="text-[11px]" />
        <Measure ref={refs.titleLine} text={title} className={`${titleSize} font-bold`} />
        <Measure ref={refs.startSmall} text={startTime} className="text-[10px]" />
        <Measure ref={refs.titleMin} text={titleMin} className={`${titleSize} font-bold`} />
        <Measure ref={refs.titleMinSmall} text={titleMin} className="text-[10px] font-bold" />
        {exam && <Measure ref={refs.badge} text={exam.label} className={EXAM_BADGE} />}
        {exam && <Measure ref={refs.badgeShort} text={exam.short} className={EXAM_BADGE} />}
        {/* Espaces entre les lignes, sans effet en flex: le texte visible se lit mot à mot,
            comme le nom accessible qui le reprend (WCAG 2.5.3). */}
        {vertical ? (
          // Voie étroite: titre puis horaires de haut en bas, en deux colonnes quand la largeur
          // le permet, sinon à la suite; jamais coupés ni en syllabes, points de suspension au-delà.
          <span
            className={`flex min-h-0 flex-1 ${layout.mode === "stack" ? "flex-col" : "flex-row gap-1"} [writing-mode:vertical-rl] hyphens-none`}
          >
            {layout.examBadge === "title" ? (
              // L'étiquette ouvre la colonne du titre.
              <span className="flex min-h-0 items-center gap-1">
                <ExamBadge text={badgeText} vertical className="shrink-0" />{" "}
                <span
                  ref={refs.title}
                  className={`min-h-0 truncate text-xs leading-[1.2] font-bold ${dim}`}
                >
                  {title}
                </span>
              </span>
            ) : (
              <span
                ref={refs.title}
                className={`min-h-0 truncate text-xs leading-[1.2] font-bold ${dim}`}
              >
                {title}
              </span>
            )}{" "}
            {time && (
              <span className="flex shrink-0 items-center gap-1">
                <span
                  className={`shrink-0 text-[11px] leading-[1.05] whitespace-nowrap ${timeColor}`}
                >
                  {time}
                </span>
                {markerIcons}
              </span>
            )}
          </span>
        ) : stack ? (
          <>
            {layout.examBadge === "row" && (
              <ExamBadge text={badgeText} className="shrink-0 self-start" />
            )}{" "}
            <span
              ref={refs.title}
              className={`w-full shrink-0 ${titleSize} font-bold text-ellipsis hyphens-none ${layout.titleLines === 2 ? "line-clamp-2" : "line-clamp-1"}`}
            >
              {layout.examBadge === "title" && (
                <>
                  <ExamBadge text={badgeText} className="align-[1px]" />{" "}
                </>
              )}
              <span className={dim}>
                {activity && (
                  <>
                    <ActivityBadge>{activity}</ActivityBadge>{" "}
                  </>
                )}
                {title}
              </span>
            </span>{" "}
            {timeText}{" "}
            {showPlace &&
              (course.online ? (
                // La caméra suit les horaires, avec les autres marques; sans place à côté
                // d'eux, elle reste devant "Distanciel".
                <span
                  className={`flex max-w-full shrink-0 items-center gap-1 text-[11px] font-bold ${dim}`}
                >
                  {!layout.markers && onlineMarker}
                  {/* Colonnes étroites de la vue semaine: points de suspension plutôt qu'un mot coupé. */}
                  <span className="truncate">{ONLINE}</span>
                </span>
              ) : (
                // Sans place à côté des horaires, la marque du cours commun passe devant la salle.
                <span
                  className={`max-w-full shrink-0 truncate font-mono text-[11px] ${!layout.markers && others.length > 0 ? "flex items-center gap-1" : ""} ${dim}`}
                >
                  {!layout.markers && others.length > 0 ? (
                    <>
                      {sharedMarker}
                      <span className="truncate">{course.rooms.join(", ")}</span>
                    </>
                  ) : (
                    course.rooms.join(", ")
                  )}
                </span>
              ))}
          </>
        ) : compact ? (
          // Plus petites cartes: titre puis heure de début serrés, à l'interligne 1; 2 px de
          // padding, repris par la marge, gardent les jambages hors de la coupe du titre.
          <>
            {layout.examBadge === "title" ? (
              <span className="flex min-w-0 items-center gap-1">
                <ExamBadge text={badgeText} tight className="shrink-0" /> {compactTitle}
              </span>
            ) : (
              compactTitle
            )}{" "}
            {timeText}
          </>
        ) : (
          // Carte courte: titre et horaires sur une ligne, le titre tronqué avant les horaires.
          <span className="flex min-w-0 items-baseline gap-1.5">
            {layout.examBadge === "title" && <ExamBadge text={badgeText} className="shrink-0" />}{" "}
            <span
              ref={refs.title}
              className={`min-w-0 truncate ${titleSize} font-bold hyphens-none ${dim}`}
            >
              {title}
            </span>{" "}
            {timeText}
          </span>
        )}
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
function PeriodCard({ period, past, week, onOpen }: PeriodCardProps) {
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
          className={`${week ? "line-clamp-2 text-xs text-ellipsis hyphens-none" : "truncate text-[13px]"} font-bold ${dim}`}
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
