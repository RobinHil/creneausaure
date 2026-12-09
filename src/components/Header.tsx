import DayNav from "./DayNav.tsx";

interface HeaderProps {
  title: string;
  updatedAt: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
}

/** En-tête de la vue jour: logo, puis flèches autour de la date. */
export default function Header({ title, updatedAt, ...nav }: HeaderProps) {
  return (
    <header className="border-b-2 border-encre bg-surface">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <img src="./favicon.svg" alt="" width={26} height={26} />
          <span className="font-titre text-xl leading-none">Créneausaure</span>
        </div>
        <DayNav title={title} subtitle={updatedAt} {...nav} />
      </div>
    </header>
  );
}
