import { useLayoutEffect, useState } from "react";
import DayView from "./components/DayView.tsx";
import DetailPanel from "./components/DetailPanel.tsx";
import Header from "./components/Header.tsx";
import { type Clock, systemClock, useNow } from "./lib/clock.ts";
import { defaultDay } from "./lib/defaultDay.ts";
import { formatDayTitle, formatUpdatedAt } from "./lib/format.ts";
import type { Course, Snapshot } from "./lib/snapshot.ts";
import { moveToWeek, scheduleWindow, stepDay, weekIndex } from "./lib/window.ts";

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
  const [day, setDay] = useState(() => defaultDay(now));
  const step = (delta: -1 | 1) => setDay((current) => stepDay(current, delta, range) ?? current);
  // Cours ouvert dans le panneau et carte qui l'a ouvert, pour lui rendre le focus.
  const [detail, setDetail] = useState<{ course: Course; card: HTMLElement } | null>(null);
  const detailOpen = detail !== null;

  // Avant la peinture: dès que la date est visible, les flèches du clavier répondent.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      // Panneau ouvert: le jour derrière lui ne bouge pas.
      if (!delta || detailOpen || event.defaultPrevented || isEditable(event.target)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      setDay((current) => stepDay(current, delta, range) ?? current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [range, detailOpen]);

  return (
    <div className="min-h-dvh bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre">
      <Header
        title={formatDayTitle(day)}
        updatedAt={formatUpdatedAt(snapshot.generatedAt)}
        hasPrevious={stepDay(day, -1, range) !== null}
        hasNext={stepDay(day, 1, range) !== null}
        onStep={step}
        week={weekIndex(day, range)}
        onSelectWeek={(week) => setDay((current) => moveToWeek(current, week, range))}
      />
      <main className="mx-auto max-w-3xl">
        <DayView
          date={day}
          courses={snapshot.courses}
          now={now}
          onOpenCourse={(course, card) => setDetail({ course, card })}
        />
      </main>
      {detail && (
        <DetailPanel
          key={detail.course.uid}
          course={detail.course}
          onClose={() => {
            detail.card.focus();
            setDetail(null);
          }}
        />
      )}
    </div>
  );
}
