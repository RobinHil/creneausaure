import { type CSSProperties, useContext, useLayoutEffect, useRef, useState } from "react";
import DayView from "./components/DayView.tsx";
import DetailPanel from "./components/DetailPanel.tsx";
import { CardRooms, useCardRooms } from "./components/cardRooms.ts";
import { PillSizing, usePillSizing } from "./components/pillSizes.ts";
import { DinoPlace } from "./components/DinoSpots.tsx";
import { DinoFacing } from "./components/dinoFacing.ts";
import Header from "./components/Header.tsx";
import StaleBanner from "./components/StaleBanner.tsx";
import WeekView from "./components/WeekView.tsx";
import { type Clock, systemClock, useNow } from "./lib/clock.ts";
import { PX_PER_MINUTE, axisFor, axisScale, nowLineTop } from "./lib/dayLayout.ts";
import { defaultDay } from "./lib/defaultDay.ts";
import { useDinoPlus } from "./lib/dinoPlus.ts";
import { daySlots } from "./lib/dinoSpots.ts";
import {
  type DinoDraw,
  type FacingSeed,
  type ScreenSlots,
  dinoDraw,
  facingSeed,
  withoutPlus,
} from "./lib/drawDinos.ts";
import {
  formatDayTitle,
  formatShortDayTitle,
  formatUpdatedAt,
  formatUpdatedOn,
  formatWeekTitle,
} from "./lib/format.ts";
import { MARGINS_QUERY, WIDE_QUERY, useMediaQuery } from "./lib/media.ts";
import { dayMood } from "./lib/mood.ts";
import {
  type ClassFilter,
  type View,
  readClassFilter,
  readDinoPlus,
  readFreeBands,
  readView,
  saveClassFilter,
  saveDinoPlus,
  saveFreeBands,
  saveView,
} from "./lib/preferences.ts";
import { effectiveFilter, visibleOn } from "./lib/uselessFilter.ts";
import { useScreenDinos } from "./lib/useScreenDinos.ts";
import { SharedCourses, sharedClasses } from "./lib/sharedCourses.ts";
import type { ClassId, Course, Snapshot } from "./lib/snapshot.ts";
import { isStale } from "./lib/staleness.ts";
import { useTheme } from "./lib/theme.ts";
import { useAxisHeight } from "./lib/useAxisHeight.ts";
import { defaultWeekDay, mondayOf, weekDays } from "./lib/week.ts";
import {
  moveToWeek,
  parisDate,
  scheduleWindow,
  stepDay,
  stepWeek,
  weekIndex,
} from "./lib/window.ts";

interface AppProps {
  snapshot: Snapshot;
  clock?: Clock;
  /** Ordre tiré des espèces, injectable pour les tests; par défaut, un nouveau à chaque ouverture. */
  draw?: DinoDraw;
  /** Graine du sens des dinos, injectable pour les tests; par défaut, une nouvelle à chaque ouverture. */
  facing?: FacingSeed;
}

/** Le clavier appartient au champ de saisie qui a le focus, s'il y en a un. */
function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))
  );
}

/** Dans la vue, chaque bouton est une carte qui ouvre un cours ou une période. */
const isCard = (target: Element) => target.closest("main button") !== null;

/**
 * Colonne de 48rem de la vue jour, centrée dans une bande de toute la largeur. Panneau
 * ouvert à côté (D026), elle s'écarte du centre juste assez pour finir 24 px avant ses
 * 360 px (408 px à droite): la bande glisse par `translate`, en pourcentage de sa propre
 * largeur, sans mise en page pendant le mouvement (D040). Collée à gauche sans la place,
 * la colonne se resserre d'un coup, avant le glissement.
 */
function dayColumn(besidePanel: boolean): { band: CSSProperties; column: string } {
  // Marge de la colonne centrée, resserrée s'il le faut à la place laissée par le panneau.
  const margin = "max(50% - 24rem, 204px)";
  return besidePanel
    ? {
        band: { translate: `max(-1 * ${margin}, min(0px, ${margin} - 408px)) 0` },
        column: "mx-auto max-w-[min(48rem,100%-408px)]",
      }
    : { band: { translate: "0px 0px" }, column: "mx-auto max-w-3xl" };
}

/** Fondu des dinos des marges de la vue jour, sur leur propre calque (D040). */
const MARGIN_FADE =
  "isolate transition-opacity duration-150 ease-out motion-reduce:transition-none";

/** Glissement de la bande de la vue jour quand le panneau s'ouvre ou se ferme. */
const BAND_MOTION = "transition-[translate] duration-150 ease-out motion-reduce:transition-none";

/**
 * Arrivée de la vue: 1 jour ou semaine suivant, -1 précédent, glissés de ce côté; "view"
 * après un changement de vue, en fondu; 0 à l'ouverture, sans mouvement.
 */
type Arrival = -1 | 0 | 1 | "view";

/** Jour affiché et arrivée de la vue qui le montre. */
interface Shown {
  day: string;
  arrival: Arrival;
  /** Opacité de départ de l'arrivée: celle de la vue remplacée si elle bougeait encore (D040) */
  from: number;
}

/** Affichage après un pas vers `next`; inchangé, sens compris, si le jour ne bouge pas. */
function moveTo(shown: Shown, next: string | null, direction: -1 | 1, from: number): Shown {
  return next === null || next === shown.day ? shown : { day: next, arrival: direction, from };
}

/**
 * Opacité de la vue affichée si elle est encore en mouvement (arrivée en cours, doigt qui la
 * fait glisser), 0 sinon: la vue suivante en repart au lieu de clignoter.
 */
function departure(view: HTMLElement | null): number {
  if (!view) return 0;
  const moving = view.style.opacity !== "" || view.getAnimations().length > 0;
  return moving ? Number(getComputedStyle(view).opacity) : 0;
}

const ARRIVALS = {
  1: "motion-safe:animate-entree-droite",
  [-1]: "motion-safe:animate-entree-gauche",
  view: "motion-safe:animate-fondu",
  0: "",
} as const;

/** Page de l'EDT; les cours communs à plusieurs classes sont relevés une fois pour toutes les cartes. */
export default function App({ facing, ...props }: AppProps) {
  const [shared] = useState(() => sharedClasses(props.snapshot.courses));
  // Un sens par emplacement et par ouverture de page, comme le tirage des espèces.
  const [seed] = useState(() => facing ?? facingSeed());
  // Cartes qui ont la place d'un dino, signalée par chacune une fois son texte posé (D050): le
  // tirage ne compte que celles-là, pour qu'un dino invisible ne prenne l'espèce de personne.
  const [rooms, reportRoom] = useCardRooms();
  // Largeur de chaque bande libre et de sa pastille, signalée par la bande (D065): les dinos de
  // la bande se posent autour de la pastille ou à ses côtés selon la place.
  const pillSizing = usePillSizing();
  return (
    <SharedCourses value={shared}>
      <DinoFacing value={seed}>
        <CardRooms value={reportRoom}>
          <PillSizing value={pillSizing}>
            <Schedule {...props} rooms={rooms} />
          </PillSizing>
        </CardRooms>
      </DinoFacing>
    </SharedCourses>
  );
}

function Schedule({
  snapshot,
  clock = systemClock,
  draw: injectedDraw,
  rooms,
}: AppProps & { rooms: ReadonlySet<string> }) {
  const now = useNow(clock);
  const { sizes } = useContext(PillSizing);
  // Un tirage par ouverture de page: changer de jour, de semaine ou de vue garde les dinos posés.
  const [draw] = useState(() => injectedDraw ?? dinoDraw());
  // Fenêtre et jour d'ouverture restent ceux du chargement; seuls l'état des cours et le marqueur suivent l'heure.
  const [range] = useState(() => scheduleWindow(now));
  // Cours ouvert dans le panneau et carte qui l'a ouvert, pour lui rendre le focus.
  const [detail, setDetail] = useState<{ course: Course; card: HTMLElement } | null>(null);
  const detailOpen = detail !== null;
  // Panneau latéral en train de sortir: la vue reprend déjà sa place, en même temps que lui.
  const [panelLeaving, setPanelLeaving] = useState(false);
  const besidePanel = detailOpen && !panelLeaving;
  // Âge des données jugé à l'ouverture, comme la fenêtre: le bandeau ne surgit pas en cours de lecture.
  const [stale] = useState(() => isStale(snapshot.generatedAt, now));
  const wide = useMediaQuery(WIDE_QUERY);
  const roomyMargins = useMediaQuery(MARGINS_QUERY);
  const [theme, setTheme] = useTheme();
  // Bandes des créneaux libres, masquables depuis le menu Réglages et mémorisées (D045).
  const [freeBands, setFreeBands] = useState(readFreeBands);
  const toggleFreeBands = (shown: boolean) => {
    setFreeBands(shown);
    saveFreeBands(shown);
  };
  // Dino+ (D062): désactivé, seuls les dinos des cartes et des pastilles horaires restent, avec
  // ceux de l'en-tête, du bandeau, de l'état vide, des têtes du calendrier (D063) et du détail (D066);
  // les autres s'effacent en fondu puis quittent le tirage.
  const [dinoPlus, setDinoPlus] = useState(readDinoPlus);
  const toggleDinoPlus = (on: boolean) => {
    setDinoPlus(on);
    saveDinoPlus(on);
  };
  const plus = useDinoPlus(dinoPlus);
  // Classe seule affichée, choisie par les têtes de colonnes et mémorisée (D048): retoucher la
  // classe filtrée rend les deux, toucher l'autre passe directement à elle.
  const [classFilter, setClassFilter] = useState<ClassFilter>(readClassFilter);
  const toggleClass = (id: ClassId) => {
    const next = classFilter === id ? null : id;
    setClassFilter(next);
    saveClassFilter(next);
  };
  // Cours des classes affichées: la présence du samedi suit seulement elles.
  const courses =
    classFilter === null
      ? snapshot.courses
      : snapshot.courses.filter((course) => course.classId === classFilter);
  // Un jour où filtrer n'a pas de sens (jour vide, mêmes cours) montre les deux classes: l'axe,
  // l'état vide, l'humeur du dino et les places libres ne suivent le filtre que les autres jours.
  const filterOn = (date: string) => effectiveFilter(snapshot.courses, date, classFilter);
  const visibleOnDay = (date: string) => visibleOn(snapshot.courses, date, filterOn(date));
  // Vue choisie sur l'appareil; sans choix, semaine à partir de 64rem et jour en dessous.
  const [chosenView, setChosenView] = useState<View | null>(readView);
  const view = chosenView ?? (wide ? "week" : "day");
  const weekView = view === "week";
  // La vue semaine montre la semaine du jour retenu: les deux vues partagent ce jour.
  const [{ day, arrival, from }, setShown] = useState<Shown>(() => ({
    day: weekView ? defaultWeekDay(now, snapshot.courses) : defaultDay(now),
    arrival: 0,
    from: 0,
  }));
  // Vue affichée (jour ou grille de la semaine), dont la suivante reprend l'opacité.
  const viewRef = useRef<HTMLDivElement>(null);
  const selectView = (next: View) => {
    setChosenView(next);
    saveView(next);
    if (next === view) return;
    const opacity = departure(viewRef.current);
    setShown((shown) => ({ ...shown, arrival: "view", from: opacity }));
  };
  // Les flèches avancent d'un jour en vue jour, d'une semaine en vue semaine.
  const stepBy = weekView ? stepWeek : stepDay;
  const step = (delta: -1 | 1) => {
    const opacity = departure(viewRef.current);
    setShown((shown) => moveTo(shown, stepBy(shown.day, delta, range), delta, opacity));
  };
  // Remontée à chaque jour (clé), la vue rejoue son arrivée; rien avec prefers-reduced-motion.
  const arrive = {
    className: ARRIVALS[arrival],
    style: from > 0 ? ({ "--entree-depuis": from } as CSSProperties) : undefined,
  };
  const column = dayColumn(besidePanel && wide);
  const openCourse = (course: Course, card: HTMLElement) => setDetail({ course, card });
  const shownDays = weekView ? weekDays(day, courses) : [day];
  // Axe du jour ou de la semaine affichés: ses heures suivent leurs cours, sa hauteur est
  // celle que l'écran laisse, et l'échelle en découle.
  const axis = axisFor(shownDays.flatMap(visibleOnDay), shownDays);
  const [axisElement, setAxisElement] = useState<HTMLDivElement | null>(null);
  const axisHeight = useAxisHeight(axisElement);
  const pxPerMinute = axisHeight === null ? PX_PER_MINUTE : axisScale(axisHeight, axis);
  // Jour sans cours ni période en vue jour: l'état vide remplace l'axe et son marqueur de l'heure.
  const emptyDay = !weekView && visibleOnDay(day).length === 0;
  // Le dino de la tête du jour courant prend l'humeur du jour; les autres têtes sont contentes.
  const today = parisDate(now);
  const todayMood = dayMood(visibleOnDay(today), today);
  const allSlots: ScreenSlots = {
    header: !wide,
    stale,
    margins: !weekView && roomyMargins,
    columns: !weekView,
    // Têtes de jours, devant leur nom, et têtes de classes de chaque jour de la semaine.
    heads: shownDays,
    classHeads: weekView,
    // Une seule classe: pas de bande libre, donc ni pastille à garnir ni place commune.
    days: emptyDay
      ? []
      : shownDays.map((date) =>
          daySlots(
            visibleOnDay(date),
            date,
            pxPerMinute,
            axis,
            weekView,
            filterOn(date),
            rooms,
            sizes,
          ),
        ),
    // Hauteur de l'axe en largeurs de jour: la semaine, haute et étroite par jour, éloigne plus
    // les dinos de haut en bas que de gauche à droite.
    aspect:
      axisElement && axisHeight
        ? Math.min(
            8,
            Math.max(
              1,
              Math.round((2 * axisHeight * shownDays.length) / axisElement.clientWidth) / 2,
            ),
          )
        : undefined,
    // Diagonale de l'écran en largeurs de jour, au dixième: le plancher des jumeaux qui décide
    // des places latérales des bandes (D065).
    diagonal:
      axisElement && axisElement.clientWidth > 0
        ? Math.round(
            (10 * Math.hypot(window.innerWidth, window.innerHeight) * shownDays.length) /
              axisElement.clientWidth,
          ) / 10
        : undefined,
    now: !weekView && !emptyDay && nowLineTop(now, day, pxPerMinute, axis) !== null,
    empty: emptyDay,
    detail: detailOpen,
  };
  const slots = plus.drawn ? allSlots : withoutPlus(allSlots);
  // Un tirage injecté est un tirage fixé: pas de variation d'un écran à l'autre.
  const opening = useContext(DinoFacing);
  const dinos = useScreenDinos(
    draw,
    slots,
    `${view} ${shownDays.join()} ${classFilter}`,
    injectedDraw ? null : opening,
  );

  // Avant la peinture: dès que la date est visible, les flèches du clavier répondent.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      // Panneau ouvert: le jour derrière lui ne bouge pas.
      if (!delta || detailOpen || event.defaultPrevented || isEditable(event.target)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const opacity = departure(viewRef.current);
      setShown((shown) => moveTo(shown, stepBy(shown.day, delta, range), delta, opacity));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [range, detailOpen, stepBy]);

  return (
    // Colonne de la hauteur de l'écran (100dvh suit la barre d'adresse mobile): la vue prend
    // ce que laissent l'en-tête et le bandeau, et ne la dépasse qu'en paysage (AXIS_FILL).
    <div
      data-dino-plus={plus.fade ?? undefined}
      className="flex min-h-dvh flex-col bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre"
    >
      <Header
        title={weekView ? formatWeekTitle(mondayOf(day)) : formatDayTitle(day)}
        shortTitle={weekView ? undefined : formatShortDayTitle(day)}
        updatedAt={formatUpdatedAt(snapshot.generatedAt)}
        hasPrevious={stepBy(day, -1, range) !== null}
        hasNext={stepBy(day, 1, range) !== null}
        onStep={step}
        week={weekIndex(day, range)}
        onSelectWeek={(week) => {
          const opacity = departure(viewRef.current);
          setShown((shown) =>
            moveTo(
              shown,
              moveToWeek(shown.day, week, range),
              week > weekIndex(shown.day, range) ? 1 : -1,
              opacity,
            ),
          );
        }}
        view={view}
        onSelectView={selectView}
        theme={theme}
        onSelectTheme={setTheme}
        freeBands={freeBands}
        onToggleFreeBands={toggleFreeBands}
        dinoPlus={dinoPlus}
        onToggleDinoPlus={toggleDinoPlus}
        wide={wide}
        dino={dinos.header}
        mood={dayMood(visibleOnDay(day), day)}
        titleDino={weekView ? undefined : dinos.heads?.[0]}
        titleMood={day === today ? todayMood : "content"}
      />
      {stale &&
        // Aligné sur la vue qu'il précède, et resserré ou déplacé comme elle quand le panneau
        // est ouvert.
        (weekView ? (
          <StaleBanner
            updatedOn={formatUpdatedOn(snapshot.generatedAt)}
            dino={dinos.stale}
            className={`px-3 pt-3.5 lg:px-6 ${besidePanel ? "lg:pr-[408px]" : ""}`}
          />
        ) : (
          <div className={BAND_MOTION} style={column.band}>
            <StaleBanner
              updatedOn={formatUpdatedOn(snapshot.generatedAt)}
              dino={dinos.stale}
              className={`${column.column} px-3 pt-2`}
            />
          </div>
        ))}
      {weekView ? (
        // Panneau ouvert: la grille se resserre d'un coup pour lui laisser ses 360 px à droite;
        // animer sa largeur referait la mise en page à chaque image (D040).
        // Sous 64rem, la semaine garde sa largeur desktop minimale et défile à l'horizontale.
        <main
          className={`flex min-h-min flex-1 flex-col px-3 pt-3.5 pb-3 max-lg:overflow-x-auto lg:overflow-x-clip lg:px-6 ${besidePanel ? "lg:pr-[408px]" : ""}`}
        >
          <div
            key={day}
            ref={viewRef}
            className={`flex flex-1 translate-x-0 flex-col max-lg:min-w-[60rem] ${arrive.className}`}
            style={arrive.style}
          >
            <WeekView
              days={shownDays}
              courses={snapshot.courses}
              now={now}
              onOpenCourse={openCourse}
              pxPerMinute={pxPerMinute}
              axis={axis}
              axisRef={setAxisElement}
              headDinos={dinos.heads}
              classDinos={dinos.classHeads}
              todayMood={todayMood}
              pillDinos={dinos.pills}
              spotDinos={dinos.spots}
              cardDinos={dinos.cards}
              freeBands={freeBands}
              classFilter={classFilter}
              onToggleClass={toggleClass}
            />
          </div>
        </main>
      ) : (
        // À partir de 64rem, panneau ouvert: la colonne ne bouge que si elle passerait dessous.
        // Le jour qui arrive en glissant ne déborde pas de la page.
        <main
          className={`relative flex flex-1 flex-col overflow-x-clip ${BAND_MOTION}`}
          style={column.band}
        >
          {/* Marges de part et d'autre de la colonne, à partir de 68rem: un dino à la largeur
              de chacune. Panneau ouvert, la colonne glisse vers la marge gauche et le panneau
              couvre la droite: les deux s'effacent en fondu. */}
          {dinos.margins?.map((species, side) => (
            <DinoPlace
              key={side}
              species={species}
              slot={`margin-${side}`}
              className={`dino-place-large absolute inset-y-0 w-[max(0px,50%-24rem)] p-6 [--dino-max:160px] ${side === 0 ? "left-0 items-end" : "right-0 items-start"} ${MARGIN_FADE} ${besidePanel ? "opacity-0" : ""}`}
            />
          ))}
          <DayView
            key={day}
            ref={viewRef}
            className={`${column.column} ${arrive.className}`}
            style={arrive.style}
            reveal={arrival === 0 || arrival === "view"}
            date={day}
            courses={snapshot.courses}
            now={now}
            onOpenCourse={openCourse}
            pxPerMinute={pxPerMinute}
            axis={axis}
            axisRef={setAxisElement}
            onSwipe={step}
            canSwipe={(delta) => stepBy(day, delta, range) !== null}
            freeBands={freeBands}
            classFilter={classFilter}
            onToggleClass={toggleClass}
            dinos={{
              columns: dinos.columns,
              pills: dinos.pills[0] ?? [],
              spots: dinos.spots[0] ?? [],
              cards: dinos.cards,
              now: dinos.now,
              empty: dinos.empty,
            }}
          />
        </main>
      )}
      {detail && (
        // Une seule ouverture: choisir une autre carte remplace le cours dans le même panneau.
        <DetailPanel
          course={detail.course}
          opener={detail.card}
          besideGrid={wide}
          keepsOpen={isCard}
          dino={dinos.detail}
          roomDino={dinos.detailRoom}
          onLeaving={setPanelLeaving}
          onClose={() => {
            detail.card.focus();
            setDetail(null);
            setPanelLeaving(false);
          }}
        />
      )}
    </div>
  );
}
