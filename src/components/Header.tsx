import type { Species } from "../lib/drawDinos.ts";
import { useInstall } from "../lib/install.ts";
import type { Mood } from "../lib/mood.ts";
import type { Theme, View } from "../lib/preferences.ts";
import DayNav from "./DayNav.tsx";
import { Dino } from "./Dinos.tsx";
import InstallButton from "./InstallButton.tsx";
import SettingsMenu from "./SettingsMenu.tsx";
import ViewToggle from "./ViewToggle.tsx";
import WeekSelector from "./WeekSelector.tsx";

interface HeaderProps {
  title: string;
  /** Forme abrégée du titre, prise sous 64rem seulement quand le titre complet ne tient pas. */
  shortTitle?: string;
  updatedAt: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onStep: (delta: -1 | 1) => void;
  week: number;
  onSelectWeek: (week: number) => void;
  view: View;
  onSelectView: (view: View) => void;
  theme: Theme;
  onSelectTheme: (theme: Theme) => void;
  /** Bandes des créneaux libres affichées, bascule rangée dans le menu Réglages (D045). */
  freeBands: boolean;
  onToggleFreeBands: (shown: boolean) => void;
  dinoPlus: boolean;
  onToggleDinoPlus: (on: boolean) => void;
  /** À partir de 64rem: en-tête sur une ligne, quelle que soit la vue. */
  wide?: boolean;
  /** Sous 64rem, dino tiré à droite du logo; au-delà, le logo en tient lieu. */
  dino?: Species;
  /** Humeur du dino d'en-tête, celle du jour affiché (src/lib/mood.ts). */
  mood: Mood;
  /** Vue jour: dino devant le titre, qui prend `titleMood`. */
  titleDino?: Species;
  /** Humeur du dino du titre: celle du jour s'il est aujourd'hui, content sinon. */
  titleMood?: Mood;
}

/**
 * En-tête compact sous 64rem (logo, sélecteurs de vue et de semaine, puis flèches
 * autour de la date) ou sur une ligne au-delà (logo, flèches et titre, sélecteurs à droite).
 * Le menu Réglages, discret, se tient au bout de la première ligne, précédé du bouton
 * d'installation hors de l'application installée.
 * Les flèches avancent d'un jour en vue jour, d'une semaine en vue semaine.
 */
export default function Header({
  title,
  shortTitle,
  updatedAt,
  week,
  onSelectWeek,
  view,
  onSelectView,
  theme,
  onSelectTheme,
  freeBands,
  onToggleFreeBands,
  dinoPlus,
  onToggleDinoPlus,
  wide,
  dino,
  mood,
  titleDino,
  titleMood,
  ...nav
}: HeaderProps) {
  const unit = view === "week" ? "week" : "day";
  const install = useInstall();
  if (wide) {
    return (
      <header className="flex items-center gap-5 border-b-2 border-encre bg-surface px-6 py-3">
        <div className="flex shrink-0 items-center gap-2">
          <img src="./favicon.svg" alt="" width={40} height={40} />
          {/* Sous 85rem (xl), le logo seul et des sélecteurs à la largeur de leurs libellés,
              courts pour les semaines, laissent au titre la place de tenir sur une ligne. */}
          <span className="hidden font-titre text-[26px] leading-none xl:inline">Créneausaure</span>
        </div>
        <div className="ml-3 min-w-0 flex-1">
          <DayNav
            title={title}
            subtitle={updatedAt}
            unit={unit}
            dino={titleDino}
            mood={titleMood}
            dinoSlot="title"
            inline
            {...nav}
          />
        </div>
        <div className="shrink-0 xl:w-[180px]">
          <ViewToggle view={view} onSelect={onSelectView} />
        </div>
        <div className="shrink-0 xl:w-[300px]">
          <WeekSelector week={week} onSelect={onSelectWeek} />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <InstallButton install={install} />
          <SettingsMenu
            theme={theme}
            onSelect={onSelectTheme}
            freeBands={freeBands}
            onToggleFreeBands={onToggleFreeBands}
            dinoPlus={dinoPlus}
            onToggleDinoPlus={onToggleDinoPlus}
          />
        </div>
      </header>
    );
  }
  return (
    <header className="border-b-2 border-encre bg-surface">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="./favicon.svg" alt="" width={26} height={26} />
            <span className="font-titre text-xl leading-none">Créneausaure</span>
          </div>
          <div className="flex items-center gap-3">
            <InstallButton install={install} />
            <SettingsMenu
              theme={theme}
              onSelect={onSelectTheme}
              freeBands={freeBands}
              onToggleFreeBands={onToggleFreeBands}
              dinoPlus={dinoPlus}
              onToggleDinoPlus={onToggleDinoPlus}
            />
            {/* Change d'humeur sans animation, et regarde de son côté tiré (D050).
                Sous 360 px, il laisse sa place au bouton d'installation. */}
            {dino && (
              <Dino
                species={dino}
                slot="header"
                humeur={mood}
                className={`size-[38px] ${install ? "max-[359px]:hidden" : ""}`}
              />
            )}
          </div>
        </div>
        {/* Les deux sélecteurs partagent une ligne; trop étroite pour eux (320 px), celui des semaines passe dessous. */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="shrink-0">
            <ViewToggle view={view} onSelect={onSelectView} />
          </div>
          <div className="min-w-48 flex-1">
            <WeekSelector week={week} onSelect={onSelectWeek} />
          </div>
        </div>
        <DayNav
          title={title}
          shortTitle={shortTitle}
          subtitle={updatedAt}
          unit={unit}
          dino={titleDino}
          mood={titleMood}
          dinoSlot="title"
          {...nav}
        />
      </div>
    </header>
  );
}
