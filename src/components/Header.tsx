import DayNav from "./DayNav.tsx";
import WeekSelector from "./WeekSelector.tsx";

interface HeaderProps {
  title: string;
  updatedAt: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
  week: number;
  onSelectWeek: (week: number) => void;
  /** Vue semaine: en-tête sur une ligne, flèches d'une semaine à l'autre. */
  weekView?: boolean;
}

/**
 * En-tête de la vue jour (logo, sélecteur de semaine, puis flèches autour de la date)
 * ou de la vue semaine (logo, flèches autour de la semaine, sélecteur à droite).
 */
export default function Header({
  title,
  updatedAt,
  week,
  onSelectWeek,
  weekView,
  ...nav
}: HeaderProps) {
  if (weekView) {
    return (
      <header className="flex items-center gap-5 border-b-2 border-encre bg-surface px-6 py-3">
        <div className="flex shrink-0 items-center gap-2">
          <img src="./favicon.svg" alt="" width={40} height={40} />
          <span className="font-titre text-[26px] leading-none">Créneausaure</span>
        </div>
        <div className="ml-3 min-w-0 flex-1">
          <DayNav title={title} subtitle={updatedAt} unit="week" {...nav} />
        </div>
        <div className="w-[300px] shrink-0">
          <WeekSelector week={week} onSelect={onSelectWeek} />
        </div>
      </header>
    );
  }
  return (
    <header className="border-b-2 border-encre bg-surface">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <img src="./favicon.svg" alt="" width={26} height={26} />
          <span className="font-titre text-xl leading-none">Créneausaure</span>
        </div>
        <WeekSelector week={week} onSelect={onSelectWeek} />
        <DayNav title={title} subtitle={updatedAt} {...nav} />
      </div>
    </header>
  );
}
