import { useLayoutEffect, useState } from "react";
import DayView from "./components/DayView.tsx";
import DetailPanel from "./components/DetailPanel.tsx";
import Header from "./components/Header.tsx";
import WeekView from "./components/WeekView.tsx";
import { type Clock, systemClock, useNow } from "./lib/clock.ts";
import { defaultDay } from "./lib/defaultDay.ts";
import { formatDayTitle, formatUpdatedAt, formatWeekTitle } from "./lib/format.ts";
import { WIDE_QUERY, useMediaQuery } from "./lib/media.ts";
import type { Course, Snapshot } from "./lib/snapshot.ts";
import { defaultWeekDay, mondayOf, weekDays } from "./lib/week.ts";
import { moveToWeek, scheduleWindow, stepDay, stepWeek, weekIndex } from "./lib/window.ts";

interface AppProps {
  snapshot: Snapshot;
  clock?: Clock;
}

/** Le clavier appartient au champ de saisie qui a le focus, s'il y en a un. */
function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))
  );
}

export default function App({ snapshot, clock = systemClock }: AppProps) {
  const now = useNow(clock);
  // Fenêtre et jour d'ouverture restent ceux du chargement; seuls l'état des cours et le marqueur suivent l'heure.
  const [range] = useState(() => scheduleWindow(now));
  const weekView = useMediaQuery(WIDE_QUERY);
  // La vue semaine montre la semaine du jour retenu: les deux vues partagent ce jour.
  const [day, setDay] = useState(() =>
    weekView ? defaultWeekDay(now, snapshot.courses) : defaultDay(now),
  );
  // Les flèches avancent d'un jour en vue jour, d'une semaine en vue semaine.
  const stepBy = weekView ? stepWeek : stepDay;
  const step = (delta: -1 | 1) => setDay((current) => stepBy(current, delta, range) ?? current);
  // Cours ouvert dans le panneau et carte qui l'a ouvert, pour lui rendre le focus.
  const [detail, setDetail] = useState<{ course: Course; card: HTMLElement } | null>(null);
  const detailOpen = detail !== null;
  const openCourse = (course: Course, card: HTMLElement) => setDetail({ course, card });

  // Avant la peinture: dès que la date est visible, les flèches du clavier répondent.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      // Panneau ouvert: le jour derrière lui ne bouge pas.
      if (!delta || detailOpen || event.defaultPrevented || isEditable(event.target)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      setDay((current) => stepBy(current, delta, range) ?? current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [range, detailOpen, stepBy]);

  return (
    <div className="min-h-dvh bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre">
      <Header
        title={weekView ? formatWeekTitle(mondayOf(day)) : formatDayTitle(day)}
        updatedAt={formatUpdatedAt(snapshot.generatedAt)}
        hasPrevious={stepBy(day, -1, range) !== null}
        hasNext={stepBy(day, 1, range) !== null}
        onStep={step}
        week={weekIndex(day, range)}
        onSelectWeek={(week) => setDay((current) => moveToWeek(current, week, range))}
        weekView={weekView}
      />
      {weekView ? (
        // Panneau ouvert: la grille se resserre pour lui laisser ses 360 px à droite.
        <main
          className={`px-6 pt-3.5 pb-6 transition-[padding] duration-150 ease-out motion-reduce:transition-none ${detailOpen ? "pr-[408px]" : ""}`}
        >
          <WeekView
            days={weekDays(day, snapshot.courses)}
            courses={snapshot.courses}
            now={now}
            onOpenCourse={openCourse}
          />
        </main>
      ) : (
        <main className="mx-auto max-w-3xl">
          <DayView date={day} courses={snapshot.courses} now={now} onOpenCourse={openCourse} />
        </main>
      )}
      {detail && (
        <DetailPanel
          key={detail.course.uid}
          course={detail.course}
          besideGrid={weekView}
          onClose={() => {
            detail.card.focus();
            setDetail(null);
          }}
        />
      )}
    </div>
  );
}
