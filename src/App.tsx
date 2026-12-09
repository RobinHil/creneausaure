import DayView from "./components/DayView.tsx";
import { formatDayTitle, formatUpdatedAt } from "./lib/format.ts";
import type { Snapshot } from "./lib/snapshot.ts";
import { parisDate } from "./lib/window.ts";

interface AppProps {
  snapshot: Snapshot;
  now: Date;
}

export default function App({ snapshot, now }: AppProps) {
  const today = parisDate(now);
  return (
    <div className="min-h-dvh bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre">
      <header className="border-b-2 border-encre bg-surface">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-3 pt-3 pb-2">
          <div className="flex items-center gap-2">
            <img src="./favicon.svg" alt="" width={26} height={26} />
            <span className="font-titre text-xl leading-none">Créneausaure</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <h1 className="font-titre text-xl leading-[1.05] first-letter:uppercase">
              {formatDayTitle(today)}
            </h1>
            <span className="text-[11px] text-encre-douce">
              {formatUpdatedAt(snapshot.generatedAt)}
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl">
        <DayView date={today} courses={snapshot.courses} />
      </main>
    </div>
  );
}
