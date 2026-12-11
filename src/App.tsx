import { useLayoutEffect, useState } from "react";
import DayView from "./components/DayView.tsx";
import DetailPanel from "./components/DetailPanel.tsx";
import Header from "./components/Header.tsx";
import StaleBanner from "./components/StaleBanner.tsx";
import WeekView from "./components/WeekView.tsx";
import { type Clock, systemClock, useNow } from "./lib/clock.ts";
import { eventsOn, nowLineTop } from "./lib/dayLayout.ts";
import { defaultDay } from "./lib/defaultDay.ts";
import { type DinoDraw, dinoDraw, placeDinos } from "./lib/drawDinos.ts";
import {
  formatDayTitle,
  formatShortDayTitle,
  formatUpdatedAt,
  formatUpdatedOn,
  formatWeekTitle,
} from "./lib/format.ts";
import { dinoPills } from "./lib/freeSlots.ts";
import { WIDE_QUERY, useMediaQuery } from "./lib/media.ts";
import { dayMood } from "./lib/mood.ts";
import { type View, readView, saveView } from "./lib/preferences.ts";
import { CLASSES, type Course, type Snapshot } from "./lib/snapshot.ts";
import { isStale } from "./lib/staleness.ts";
import { useTheme } from "./lib/theme.ts";
import { defaultWeekDay, mondayOf, weekDays } from "./lib/week.ts";
import { moveToWeek, scheduleWindow, stepDay, stepWeek, weekIndex } from "./lib/window.ts";

interface AppProps {
  snapshot: Snapshot;
  clock?: Clock;
  /** Tirage des dinos, injectable pour les tests; par défaut, un nouveau à chaque ouverture. */
  draw?: DinoDraw;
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
 * Marges de la colonne de 48rem de la vue jour: centrée, et panneau ouvert à côté, écartée
 * du centre juste assez pour finir 24 px avant ses 360 px (408 px à droite), resserrée
 * quand même collée à gauche elle n'a pas la place.
 */
function dayColumn(besidePanel: boolean) {
  const centered = "max(0px, (100% - 48rem) / 2)";
  return besidePanel
    ? {
        marginLeft: "max(0px, min((100% - 48rem) / 2, 100% - 48rem - 408px))",
        marginRight: "max(408px, (100% - 48rem) / 2)",
      }
    : { marginLeft: centered, marginRight: centered };
}

/** Jour affiché et sens du pas qui y a mené: la vue qui arrive glisse de ce côté. */
interface Shown {
  day: string;
  /** 1 jour ou semaine suivant, -1 précédent; 0 à l'ouverture et après un changement de vue, qui ne glissent pas */
  arrival: -1 | 0 | 1;
}

/** Affichage après un pas vers `next`; inchangé, sens compris, si le jour ne bouge pas. */
function moveTo(shown: Shown, next: string | null, direction: -1 | 1): Shown {
  return next === null || next === shown.day ? shown : { day: next, arrival: direction };
}

export default function App({ snapshot, clock = systemClock, draw: injectedDraw }: AppProps) {
  const now = useNow(clock);
  // Un tirage par ouverture de page: changer de jour, de semaine ou de vue garde les dinos posés.
  const [draw] = useState(() => injectedDraw ?? dinoDraw());
  // Fenêtre et jour d'ouverture restent ceux du chargement; seuls l'état des cours et le marqueur suivent l'heure.
  const [range] = useState(() => scheduleWindow(now));
  // Âge des données jugé à l'ouverture, comme la fenêtre: le bandeau ne surgit pas en cours de lecture.
  const [stale] = useState(() => isStale(snapshot.generatedAt, now));
  const wide = useMediaQuery(WIDE_QUERY);
  const [theme, setTheme] = useTheme();
  // Vue choisie sur l'appareil; sans choix, semaine à partir de 64rem et jour en dessous.
  const [chosenView, setChosenView] = useState<View | null>(readView);
  const view = chosenView ?? (wide ? "week" : "day");
  const weekView = view === "week";
  // La vue semaine montre la semaine du jour retenu: les deux vues partagent ce jour.
  const [{ day, arrival }, setShown] = useState<Shown>(() => ({
    day: weekView ? defaultWeekDay(now, snapshot.courses) : defaultDay(now),
    arrival: 0,
  }));
  const selectView = (next: View) => {
    setChosenView(next);
    saveView(next);
    setShown((shown) => ({ ...shown, arrival: 0 }));
  };
  // Les flèches avancent d'un jour en vue jour, d'une semaine en vue semaine.
  const stepBy = weekView ? stepWeek : stepDay;
  const step = (delta: -1 | 1) =>
    setShown((shown) => moveTo(shown, stepBy(shown.day, delta, range), delta));
  // Remontée à chaque jour (clé), la vue rejoue son arrivée; rien avec prefers-reduced-motion.
  const slide = arrival
    ? arrival > 0
      ? "motion-safe:animate-entree-droite"
      : "motion-safe:animate-entree-gauche"
    : "";
  // Cours ouvert dans le panneau et carte qui l'a ouvert, pour lui rendre le focus.
  const [detail, setDetail] = useState<{ course: Course; card: HTMLElement } | null>(null);
  const detailOpen = detail !== null;
  const openCourse = (course: Course, card: HTMLElement) => setDetail({ course, card });
  const shownDays = weekView ? weekDays(day, snapshot.courses) : [day];
  // Jour sans cours ni période en vue jour: l'état vide remplace l'axe et son marqueur de l'heure.
  const emptyDay =
    !weekView && CLASSES.every((c) => eventsOn(snapshot.courses, day, c.id).length === 0);
  const dinos = placeDinos(draw, {
    header: !wide,
    stale,
    columns: !weekView,
    pills: shownDays.map((date) => dinoPills(snapshot.courses, date, weekView)),
    now: !weekView && !emptyDay && nowLineTop(now, day) !== null,
    empty: emptyDay,
    detail: detailOpen,
  });

  // Avant la peinture: dès que la date est visible, les flèches du clavier répondent.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      // Panneau ouvert: le jour derrière lui ne bouge pas.
      if (!delta || detailOpen || event.defaultPrevented || isEditable(event.target)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      setShown((shown) => moveTo(shown, stepBy(shown.day, delta, range), delta));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [range, detailOpen, stepBy]);

  return (
    <div className="min-h-dvh bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre">
      <Header
        title={weekView ? formatWeekTitle(mondayOf(day)) : formatDayTitle(day)}
        shortTitle={weekView ? undefined : formatShortDayTitle(day)}
        updatedAt={formatUpdatedAt(snapshot.generatedAt)}
        hasPrevious={stepBy(day, -1, range) !== null}
        hasNext={stepBy(day, 1, range) !== null}
        onStep={step}
        week={weekIndex(day, range)}
        onSelectWeek={(week) =>
          setShown((shown) =>
            moveTo(
              shown,
              moveToWeek(shown.day, week, range),
              week > weekIndex(shown.day, range) ? 1 : -1,
            ),
          )
        }
        view={view}
        onSelectView={selectView}
        theme={theme}
        onSelectTheme={setTheme}
        wide={wide}
        dino={dinos.header}
        mood={dayMood(snapshot.courses, day)}
      />
      {stale && (
        // Aligné sur la vue qu'il précède, et resserré comme elle quand le panneau est ouvert.
        <StaleBanner
          updatedOn={formatUpdatedOn(snapshot.generatedAt)}
          dino={dinos.stale}
          className={
            weekView
              ? `px-3 pt-3.5 transition-[padding] duration-150 ease-out motion-reduce:transition-none lg:px-6 ${detailOpen ? "lg:pr-[408px]" : ""}`
              : "max-w-3xl px-3 pt-2 transition-[margin] duration-150 ease-out motion-reduce:transition-none"
          }
          style={weekView ? undefined : dayColumn(detailOpen && wide)}
        />
      )}
      {weekView ? (
        // Panneau ouvert: la grille se resserre pour lui laisser ses 360 px à droite.
        // Sous 64rem, la semaine garde sa largeur desktop minimale et défile à l'horizontale.
        <main
          className={`px-3 pt-3.5 pb-6 transition-[padding] duration-150 ease-out motion-reduce:transition-none max-lg:overflow-x-auto lg:overflow-x-clip lg:px-6 ${detailOpen ? "lg:pr-[408px]" : ""}`}
        >
          <div key={day} className={`max-lg:min-w-[60rem] ${slide}`}>
            <WeekView
              days={shownDays}
              courses={snapshot.courses}
              now={now}
              onOpenCourse={openCourse}
              pillDinos={dinos.pills}
            />
          </div>
        </main>
      ) : (
        // À partir de 64rem, panneau ouvert: la colonne ne bouge que si elle passerait dessous.
        // Le jour qui arrive en glissant ne déborde pas de la page.
        <main
          className="max-w-3xl overflow-x-clip transition-[margin] duration-150 ease-out motion-reduce:transition-none"
          style={dayColumn(detailOpen && wide)}
        >
          <DayView
            key={day}
            className={slide}
            reveal={arrival === 0}
            date={day}
            courses={snapshot.courses}
            now={now}
            onOpenCourse={openCourse}
            onSwipe={step}
            dinos={{
              columns: dinos.columns,
              pills: dinos.pills[0] ?? [],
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
          onClose={() => {
            detail.card.focus();
            setDetail(null);
          }}
        />
      )}
    </div>
  );
}
