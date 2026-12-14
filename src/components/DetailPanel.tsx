import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { Species } from "../lib/drawDinos.ts";
import { type ExamSource, examLabel } from "../lib/exam.ts";
import {
  ONLINE,
  extraDescription,
  formatActivity,
  formatCourseWhen,
  formatDuration,
  formatShared,
  formatTitle,
} from "../lib/format.ts";
import { reducedMotion } from "../lib/media.ts";
import { meetingLink } from "../lib/meeting.ts";
import { useOtherClasses } from "../lib/sharedCourses.ts";
import { CLASSES, type Course } from "../lib/snapshot.ts";
import { type SnapOffsets, useSheetDrag } from "../lib/useSheetDrag.ts";
import { useVisibleViewport } from "../lib/visibleViewport.ts";
import { DinoPlace } from "./DinoSpots.tsx";
import Icon from "./Icon.tsx";
import { Dino } from "./Dinos.tsx";

const pills = { cyber: "bg-cyber-pale", dev: "bg-dev-pale" } as const;

/**
 * Pourquoi la carte porte une étiquette d'examen; une activité notée l'est déjà par la ligne
 * du type ("TD noté").
 */
const EXAM_REASONS: Record<ExamSource, string> = {
  title: "Épreuve, d'après l'intitulé",
  description: "Épreuve, d'après la description",
  graded: "",
  snapshot: "",
};

/** Au-delà de cette part de la feuille, le résumé ne fait plus un cran moyen. */
const MEDIUM_MAX = 0.6;

/**
 * Sortie du panneau latéral: son entrée à l'envers, 180 ms. Le voile de la feuille s'efface
 * en 150 ms, avant la fin de sa descente de 200 ms (D040).
 */
const EXIT = { duration: 180, easing: "cubic-bezier(0, 0, 0.2, 1)", fill: "forwards" } as const;
const BACKDROP_EXIT = { ...EXIT, duration: 150 } as const;

/** Icônes de 18 px des maquettes (design/html/Detail.html). */
const icons = {
  close: (
    <Icon size={18}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Icon>
  ),
  time: (
    <Icon size={18}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  ),
  room: (
    <Icon size={18}>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </Icon>
  ),
  activity: (
    <Icon size={18}>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
    </Icon>
  ),
  online: (
    <Icon size={18}>
      <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
    </Icon>
  ),
  link: (
    <Icon size={18}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </Icon>
  ),
  teacher: (
    <Icon size={18}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </Icon>
  ),
  description: (
    <Icon size={18}>
      <path d="M5 4h14v16H5z" />
      <path d="M9 9h6M9 13h6M9 17h3" />
    </Icon>
  ),
  exam: (
    <Icon size={18}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </Icon>
  ),
  shared: (
    <Icon size={18}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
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
  /** Carte qui a choisi le cours: chaque choix d'une autre carte remet le focus dans le panneau. */
  opener?: HTMLElement;
  /** Appelé une fois le panneau fermé, quelle que soit la manière. */
  onClose: () => void;
  /** Panneau latéral qui commence à sortir (vrai), ou retenu par le choix d'une carte (faux). */
  onLeaving?: (leaving: boolean) => void;
  /**
   * À partir de 64rem: le panneau se range sous l'en-tête, dans la place que la vue lui laisse,
   * sans rendre la page inerte.
   */
  besideGrid?: boolean;
  /** À côté de la grille, un clic sur ces éléments (les cartes) choisit un cours au lieu de fermer. */
  keepsOpen?: (target: Element) => boolean;
  /** Dino tiré pour la pastille de classe */
  dino?: Species;
  /**
   * Dino tiré pour la place que le détail laisse: sous le panneau latéral jusqu'au bas de
   * l'écran, sous le bouton Fermer dans la feuille dépliée.
   */
  roomDino?: Species;
}

/**
 * Détail d'un cours dans un <dialog>, qui monte ou glisse de 16 px en fondu à l'ouverture.
 * Sous 64rem, feuille du bas modale: page inerte, voile, Échap et clic sur le voile natifs.
 * Au-delà, panneau latéral de 360 px non modal (D026): les cartes restent cliquables et
 * remplacent le cours affiché en fondu; Échap et un clic ailleurs le ferment, et ce clic
 * n'atteint pas ce qu'il touche, comme sur le voile. Les deux boutons ferment toujours.
 */
export default function DetailPanel({
  course,
  opener,
  onClose,
  onLeaving,
  besideGrid = false,
  keepsOpen,
  dino,
  roomDino,
}: DetailPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const label = CLASSES.find((c) => c.id === course.classId)?.label ?? course.classId;
  const link = course.online ? meetingLink(course.onlineUrl) : null;
  const exam = examLabel(course);
  const others = useOtherClasses(course);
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

  // Cours remplacé panneau ouvert: le contenu arrive en fondu et son titre est annoncé.
  // Classe et UID: les copies d'un cours commun partagent leur UID.
  const shownKey = `${course.classId}-${course.uid}`;
  const [shownUid, setShownUid] = useState(shownKey);
  const [swapped, setSwapped] = useState(false);
  if (shownUid !== shownKey) {
    setShownUid(shownKey);
    setSwapped(true);
  }

  // Modal sous 64rem, non modal au-delà; passé le seuil panneau ouvert, il se rouvre dans
  // l'autre mode sans se fermer pour l'application (onClose ignore la fermeture du passage).
  // Avant la peinture: la feuille se mesure une fois ouverte.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || (dialog.open && dialog.matches(":modal") !== besideGrid)) return;
    if (dialog.open) dialog.close();
    if (besideGrid) dialog.show();
    else dialog.showModal();
  }, [besideGrid]);

  // À l'ouverture comme à chaque choix de carte: focus sur le bouton fermer rond, haut du détail.
  useEffect(() => {
    closeRef.current?.focus();
    scrollerRef.current?.scrollTo({ top: 0 });
  }, [course, opener, besideGrid]);

  // Fermeture animée (dismiss, plus bas), lue par les gestionnaires de la fenêtre posés une
  // fois par mode.
  const dismissRef = useRef(() => {});
  const onLeavingRef = useRef(onLeaving);

  // Non modal: Échap et le clic hors du panneau et des cartes sont gérés ici.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!besideGrid || !dialog) return;
    const outside = (target: EventTarget | null) =>
      target instanceof Element && !dialog.contains(target) && !keepsOpen?.(target);
    // Une sélection commencée dans le panneau et relâchée dehors ne ferme pas.
    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = outside(event.target);
    };
    const onClick = (event: MouseEvent) => {
      if (!pressedOutside || !outside(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      dismissRef.current();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      dismissRef.current();
    };
    // Phase de capture: le clic qui ferme est arrêté avant d'atteindre React et la page.
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [besideGrid, keepsOpen]);

  const close = () => dialogRef.current?.close();

  // Sous 64rem, feuille à crans (D032): le cran moyen montre le résumé, jusqu'au haut du reste
  // du détail; le plein cran s'arrête à 16 px du haut, où le voile reste à toucher pour fermer.
  const sheetRef = useRef<HTMLDivElement>(null);
  // Le <dialog> et la feuille suivent la hauteur visible, pas celle de la fenêtre agrandie (D051).
  useVisibleViewport(dialogRef, !besideGrid);
  const restRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState<"full" | "medium">("medium");
  const [offsets, setOffsets] = useState<SnapOffsets | null>(null);
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const rest = restRef.current;
    const list = scrollerRef.current;
    if (besideGrid || !sheet || !rest || !list) return setOffsets(null);
    const measure = (fromObserver = false) => {
      const height = sheet.offsetHeight;
      // Arrondi vers le bas: le haut du reste, à une fraction de pixel, ne déborde jamais.
      const shown = Math.floor(
        rest.getBoundingClientRect().top - sheet.getBoundingClientRect().top + list.scrollTop,
      );
      // Résumé trop haut pour l'écran (paysage): la feuille s'ouvre directement en plein.
      const medium = shown > height * MEDIUM_MAX ? null : height - shown;
      const update = () =>
        setOffsets((was) =>
          was?.medium === medium && was.closed === height
            ? was
            : { full: 0, medium, closed: height },
        );
      // Hauteur visible changée (barre du navigateur): le cran se repose avant la peinture, sinon
      // la feuille, déjà redimensionnée, garderait une image l'ancien décalage (D051).
      if (fromObserver) flushSync(update);
      else update();
    };
    measure();
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(sheet);
    observer.observe(rest);
    return () => observer.disconnect();
  }, [besideGrid]);
  const full = snap === "full" || offsets?.medium === null;
  // Voile qui s'efface pendant que la feuille descend; rendu si un doigt la rattrape.
  const backdrop = useRef<Animation | null>(null);
  const sheetDrag = useSheetDrag({
    sheet: sheetRef,
    scroller: scrollerRef,
    enabled: !besideGrid,
    offsets,
    snap: full ? "full" : "medium",
    onSnap: (next) => {
      if (next === "medium") scrollerRef.current?.scrollTo({ top: 0 });
      setSnap(next);
    },
    onClosing: (closing) => {
      backdrop.current?.cancel();
      backdrop.current =
        closing && !reducedMotion()
          ? (dialogRef.current?.animate(
              { opacity: [1, 0] },
              { ...BACKDROP_EXIT, pseudoElement: "::backdrop" },
            ) ?? null)
          : null;
    },
    onClosed: close,
  });

  // Fermeture par un bouton, Échap ou un clic dehors: la feuille descend comme sous le doigt,
  // le panneau latéral glisse de 16 px en s'effaçant, puis le <dialog> se ferme.
  const exit = useRef<Animation | null>(null);
  const dismiss = () => {
    const dialog = dialogRef.current;
    const sheet = sheetRef.current;
    if (!dialog?.open || !sheet || exit.current || backdrop.current) return;
    if (reducedMotion()) return dialog.close();
    if (!besideGrid) {
      if (!sheetDrag.close()) dialog.close();
      return;
    }
    const animation = sheet.animate({ opacity: [1, 0], translate: ["0 0", "16px 0"] }, EXIT);
    exit.current = animation;
    onLeaving?.(true);
    animation.finished.then(
      () => {
        exit.current = null;
        dialog.close();
      },
      // Annulée: un autre cours choisi pendant la sortie garde le panneau ouvert.
      () => {},
    );
  };
  useLayoutEffect(() => {
    dismissRef.current = dismiss;
    onLeavingRef.current = onLeaving;
  });
  // Une carte choisie pendant la sortie du panneau le garde ouvert, sur ce cours.
  useLayoutEffect(() => {
    if (!exit.current) return;
    exit.current.cancel();
    exit.current = null;
    onLeavingRef.current?.(false);
  }, [shownKey]);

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
      className={`fixed inset-x-0 top-auto bottom-[var(--visible-hidden,0px)] m-0 max-h-none w-full max-w-none overflow-visible bg-transparent p-0 backdrop:bg-voile motion-safe:backdrop:animate-fondu lg:right-6 lg:bottom-auto lg:left-auto lg:z-20 lg:w-[360px] ${placed ? "" : "lg:top-6"}`}
      style={placed ? { top } : undefined}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      // Échap sur la feuille modale: elle descend avant de se fermer. Le navigateur ferme
      // tout de suite s'il refuse d'annuler (Échap répété sans geste entre deux).
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onKeyDown={trapFocus}
      // Le voile est la zone du <dialog> hors de son contenu: un clic dessus ferme.
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOnBackdrop.current && event.target === event.currentTarget) dismiss();
      }}
    >
      <div
        ref={sheetRef}
        className={`flex flex-col rounded-t-[18px] border-t-2 border-encre bg-surface text-encre shadow-[0_-4px_0_var(--color-encre)] ${besideGrid ? (placed ? "" : "max-h-[calc(100dvh-3rem)]") : "h-[calc(var(--visible-height,100dvh)-16px)]"} lg:rounded-xl lg:border-2 lg:shadow-[3px_3px_0_var(--color-encre)] translate-x-0 motion-safe:animate-entree-bas motion-safe:lg:animate-entree-droite`}
        style={placed ? { maxHeight: `calc(100dvh - ${top + 24}px)` } : undefined}
        // Au cran moyen, aller au clavier sur ce qui dépasse du résumé déplie la feuille.
        onFocus={(event) => {
          if (!full && restRef.current?.contains(event.target)) setSnap("full");
        }}
      >
        {besideGrid ? null : offsets?.medium === null ? (
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 mb-3 h-[5px] w-11 shrink-0 rounded-full bg-encre-douce"
          />
        ) : (
          // Poignée: un tap ou Entrée déplie et réduit, comme le geste. Sa cible de 120 x 45 px
          // déborde sur le milieu vide de la ligne de la pastille.
          <button
            type="button"
            aria-label={full ? "Réduire le détail" : "Déplier le détail"}
            className="relative z-10 mx-auto mt-2.5 mb-3 h-[5px] w-11 shrink-0 cursor-pointer rounded-full bg-encre-douce before:absolute before:-inset-x-[38px] before:-inset-y-5 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-rose"
            onClick={() => {
              if (full) scrollerRef.current?.scrollTo({ top: 0 });
              setSnap(full ? "medium" : "full");
            }}
          />
        )}
        <div
          ref={scrollerRef}
          className={`min-h-0 flex-1 overscroll-contain pr-[max(18px,env(safe-area-inset-right))] pb-[calc(--spacing(6)+env(safe-area-inset-bottom))] pl-[max(18px,env(safe-area-inset-left))] lg:p-[18px] ${besideGrid || full ? "overflow-y-auto" : "overflow-hidden"}`}
        >
          <div aria-live="polite" className="sr-only">
            {/* Titre et horaires: deux séances d'une même matière s'annoncent aussi. */}
            {swapped ? `${formatTitle(course)}, ${formatCourseWhen(course)}` : ""}
          </div>
          {/* Feuille: au moins la hauteur visible, pour que le dino prenne la place sous Fermer. */}
          <div
            key={shownKey}
            className={`isolate flex flex-col gap-3.5 ${besideGrid ? "" : "min-h-full"} ${swapped ? "motion-safe:animate-fondu" : ""}`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`flex items-center gap-2 rounded-full border-2 border-encre py-0.5 pr-3 ${dino ? "pl-1" : "pl-3"} text-sm font-bold ${pills[course.classId]}`}
              >
                {dino && (
                  <Dino species={dino} slot="detail" humeur="triste" className="size-7 shrink-0" />
                )}
                {label}
              </span>
              <button
                ref={closeRef}
                type="button"
                aria-label="Fermer"
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
                onClick={dismiss}
              >
                {icons.close}
              </button>
            </div>
            {exam && (
              <span className="self-start rounded-full bg-examen px-2.5 py-0.5 text-xs font-bold text-examen-encre">
                {exam.label}
              </span>
            )}
            <h2 id={titleId} className="font-titre text-[28px] leading-[1.05] break-words">
              {formatTitle(course)}
            </h2>
            <Line icon={icons.time}>
              {course.allDay
                ? formatCourseWhen(course)
                : `${formatCourseWhen(course)} (${formatDuration(course)})`}
            </Line>
            <Line icon={icons.exam}>{exam && EXAM_REASONS[exam.source]}</Line>
            <Line icon={icons.activity}>{formatActivity(course)}</Line>
            {/* Une salle par ligne: un examen peut en lister cinq. */}
            <Line icon={icons.room} className="font-mono">
              {course.rooms.join("\n")}
            </Line>
            <Line icon={icons.online}>{course.online && ONLINE}</Line>
            <Line icon={icons.shared}>{formatShared(others)}</Line>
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
            {/* Au-delà du résumé: le cran moyen de la feuille coupe 24 px au-dessus. */}
            <div ref={restRef} className={`flex flex-col gap-3.5 ${besideGrid ? "" : "mt-2.5"}`}>
              <Line icon={icons.teacher}>{course.teacher}</Line>
              <Line icon={icons.description}>{extraDescription(course)}</Line>
              <button
                type="button"
                className="min-h-12 cursor-pointer rounded-full border-2 border-encre bg-encre text-[15px] font-bold text-fond focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
                onClick={dismiss}
              >
                Fermer
              </button>
            </div>
            {!besideGrid && roomDino && (
              // Place hors du flux: une place mesurée qui serait elle-même un élément flexible ne
              // reçoit pas sa hauteur à temps pour les requêtes de conteneur.
              <div className="relative min-h-0 flex-1">
                <DinoPlace
                  species={roomDino}
                  slot="room"
                  humeur="triste"
                  className="absolute inset-0"
                />
              </div>
            )}
          </div>
        </div>
        {placed && (
          // Sous le panneau latéral, de 16 px sous son bord à 24 px du bas de l'écran; il bouge
          // avec lui (translate-x-0 en fait le bloc conteneur: 100 % est sa hauteur).
          <DinoPlace
            species={roomDino}
            slot="room"
            humeur="triste"
            className="absolute inset-x-0 top-[calc(100%+16px)] items-start [--dino-max:160px]"
            style={{ height: `max(0px, 100dvh - ${top}px - 100% - 40px)` }}
          />
        )}
      </div>
    </dialog>
  );
}
