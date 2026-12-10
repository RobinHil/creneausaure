import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Species } from "../lib/drawDinos.ts";
import {
  ONLINE,
  extraDescription,
  formatActivity,
  formatCourseWhen,
  formatTitle,
} from "../lib/format.ts";
import { meetingLink } from "../lib/meeting.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { Dino } from "./Dinos.tsx";

const pills = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;

/** Icônes de 18 px des maquettes (design/html/Detail.html), en currentColor. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icons = {
  close: (
    <Icon>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Icon>
  ),
  time: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  ),
  room: (
    <Icon>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </Icon>
  ),
  activity: (
    <Icon>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
    </Icon>
  ),
  online: (
    <Icon>
      <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
    </Icon>
  ),
  link: (
    <Icon>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </Icon>
  ),
  teacher: (
    <Icon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </Icon>
  ),
  description: (
    <Icon>
      <path d="M5 4h14v16H5z" />
      <path d="M9 9h6M9 13h6M9 17h3" />
    </Icon>
  ),
};

/** Ligne à icône; masquée quand le flux ne donne pas l'information. */
function Line({
  icon,
  className = "",
  children,
}: {
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  if (!children) return null;
  return (
    <p className={`flex items-start gap-2.5 text-[15px] ${className}`}>
      <span className="flex h-[1.4em] shrink-0 items-center text-encre-douce">{icon}</span>
      <span className="min-w-0 break-words whitespace-pre-line">{children}</span>
    </p>
  );
}

interface DetailPanelProps {
  course: Course;
  /** Appelé une fois le panneau fermé, quelle que soit la manière. */
  onClose: () => void;
  /** À partir de 64rem: le panneau se range sous l'en-tête, dans la place que la vue lui laisse. */
  besideGrid?: boolean;
  /** Dino tiré pour la pastille de classe */
  dino?: Species;
}

/**
 * Détail d'un cours dans un <dialog> modal: feuille du bas sous 64rem, panneau
 * latéral de 360 px au-delà, qui monte ou glisse de 16 px en fondu à l'ouverture.
 * Échap, les deux boutons et un clic sur le voile le ferment; le reste de la page
 * est inerte tant qu'il est ouvert.
 */
export default function DetailPanel({ course, onClose, besideGrid, dino }: DetailPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const label = CLASSES.find((c) => c.id === course.classId)?.label ?? course.classId;
  const link = course.online ? meetingLink(course.onlineUrl) : null;
  // À partir de 64rem: haut du panneau aligné sur la vue, 14 px sous le bas réel de l'en-tête
  // (le titre peut passer sur deux lignes près de 64rem).
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!besideGrid) return;
    const place = () => {
      const header = document.querySelector("header");
      setTop(Math.max(header ? header.getBoundingClientRect().bottom : 0, 0) + 14);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [besideGrid]);
  const placed = besideGrid && top !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => dialogRef.current?.close();

  // Tab et Maj+Tab bouclent sur les contrôles du panneau au lieu d'en sortir vers le navigateur.
  function trapFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button, [href]")];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first || !last) return;
    // Hors des contrôles (zone de défilement focalisable, par exemple), on repart d'un bord.
    const index = controls.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey && index <= 0) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (index === -1 || index === controls.length - 1)) {
      event.preventDefault();
      first.focus();
    }
  }

  // Une sélection de texte commencée dans le panneau et relâchée sur le voile ne ferme pas.
  const pressedOnBackdrop = useRef(false);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`fixed inset-x-0 top-auto bottom-0 m-0 max-h-none w-full max-w-none overflow-visible bg-transparent p-0 backdrop:bg-voile motion-safe:backdrop:animate-fondu lg:right-6 lg:bottom-auto lg:left-auto lg:w-[360px] lg:backdrop:bg-transparent ${placed ? "" : "lg:top-6"}`}
      style={placed ? { top } : undefined}
      onClose={onClose}
      onKeyDown={trapFocus}
      // Le voile est la zone du <dialog> hors de son contenu: un clic dessus ferme.
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOnBackdrop.current && event.target === event.currentTarget) close();
      }}
    >
      <div
        className={`max-h-[85dvh] overflow-y-auto rounded-t-[18px] border-t-2 border-encre bg-surface px-[18px] pt-2.5 pb-6 text-encre shadow-[0_-4px_0_var(--color-encre)] ${placed ? "" : "lg:max-h-[calc(100dvh-3rem)]"} lg:rounded-xl lg:border-2 lg:p-[18px] lg:shadow-[3px_3px_0_var(--color-encre)] motion-safe:animate-entree-bas motion-safe:lg:animate-entree-droite`}
        style={placed ? { maxHeight: `calc(100dvh - ${top + 24}px)` } : undefined}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-[5px] w-11 rounded-full bg-encre-douce lg:hidden"
        />
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <span
              className={`flex items-center gap-2 rounded-full border-2 border-encre py-0.5 pr-3 ${dino ? "pl-1" : "pl-3"} text-sm font-bold ${pills[course.classId]}`}
            >
              {dino && <Dino species={dino} humeur="content" className="size-7 shrink-0" />}
              {label}
            </span>
            <button
              type="button"
              aria-label="Fermer"
              className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
              onClick={close}
            >
              {icons.close}
            </button>
          </div>
          {course.isExam && (
            <span className="self-start rounded-full bg-examen px-2.5 py-0.5 text-xs font-bold text-examen-encre">
              Examen
            </span>
          )}
          <h2 id={titleId} className="font-titre text-[28px] leading-[1.05] break-words">
            {formatTitle(course)}
          </h2>
          <Line icon={icons.time}>{formatCourseWhen(course)}</Line>
          <Line icon={icons.activity}>{formatActivity(course)}</Line>
          {/* Une salle par ligne: un examen peut en lister cinq. */}
          <Line icon={icons.room} className="font-mono">
            {course.rooms.join("\n")}
          </Line>
          <Line icon={icons.online}>{course.online && ONLINE}</Line>
          {/* Toute la ligne est le lien: 44 px de cible tactile, rognés par des marges
              négatives pour garder l'espacement des autres lignes. */}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="-my-3 flex min-h-11 items-center gap-2.5 self-start rounded-sm text-[15px] font-bold text-rose-texte focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
            >
              <span className="shrink-0 text-encre-douce">{icons.link}</span>
              <span className="underline underline-offset-2">Rejoindre sur Teams</span>
            </a>
          )}
          <Line icon={icons.teacher}>{course.teacher}</Line>
          <Line icon={icons.description}>{extraDescription(course)}</Line>
          <button
            type="button"
            className="min-h-12 cursor-pointer rounded-full border-2 border-encre bg-encre text-[15px] font-bold text-fond focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
            onClick={close}
          >
            Fermer
          </button>
        </div>
      </div>
    </dialog>
  );
}
