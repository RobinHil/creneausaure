import { type ReactNode, useId } from "react";
import { logout } from "../lib/logout.ts";
import type { Theme } from "../lib/preferences.ts";
import { usePopover } from "../lib/usePopover.ts";
import Icon from "./Icon.tsx";

interface SettingsMenuProps {
  theme: Theme;
  onSelect: (theme: Theme) => void;
  /** Bandes des créneaux libres affichées */
  freeBands: boolean;
  onToggleFreeBands: (shown: boolean) => void;
  /** Dino+: tous les dinos, ou seulement ceux des cartes, des pastilles horaires, des têtes et du détail (D062, D063, D066) */
  dinoPlus: boolean;
  onToggleDinoPlus: (on: boolean) => void;
}

const THEMES: { theme: Theme; label: string; icon: ReactNode }[] = [
  {
    theme: "light",
    label: "Clair",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </>
    ),
  },
  {
    theme: "dark",
    label: "Sombre",
    icon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  },
  {
    theme: "system",
    label: "Système",
    icon: (
      <>
        <rect width="20" height="14" x="2" y="3" rx="2" />
        <path d="M8 21h8m-4-4v4" />
      </>
    ),
  },
];

/** Engrenage Lucide (`settings`), aux six dents: un sixième de tour le laisse identique. */
const gear = (
  <>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </>
);

const LABEL = "Réglages";

/** Titre de section du menu, en légende de son groupe. */
const LEGEND = "px-2.5 pt-1.5 pb-0.5 text-[11px] font-bold text-encre-douce";

/** Interrupteur: case à piste de 32 px, pastille qui glisse à droite quand il est actif. */
function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 text-sm font-semibold hover:bg-fond">
      {label}
      <span className="relative flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer h-5 w-8 cursor-pointer appearance-none rounded-full border-2 border-encre bg-surface checked:bg-encre focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 size-3 translate-x-0 rounded-full bg-encre transition-[translate] duration-150 ease-out peer-checked:translate-x-3 peer-checked:bg-surface motion-reduce:transition-none"
        />
      </span>
    </label>
  );
}

/**
 * Pastille ronde à l'engrenage qui ouvre le menu Réglages: titre, section Thème (trois
 * boutons radio Clair, Sombre, Système, D030), section Affichage (bascules des créneaux
 * libres, D045, et de Dino+, D062), puis Se déconnecter, détaché en bas (D033). Tout y est rangé pour ne pas
 * ajouter de contrôle à la ligne de l'en-tête. Popover natif: Échap et un tap dehors le
 * ferment, le focus revient au bouton. Posé sous le bouton, aligné sur son bord droit, il
 * défile avec la page.
 */
export default function SettingsMenu({
  theme,
  onSelect,
  freeBands,
  onToggleFreeBands,
  dinoPlus,
  onToggleDinoPlus,
}: SettingsMenuProps) {
  const id = useId();
  const { buttonRef, popoverRef, open } = usePopover();

  return (
    <>
      {/* Pastille de 36 px, discrète; la cible déborde de 4 px autour du contour: 44 px.
          L'engrenage fait un sixième de tour à l'ouverture. */}
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        aria-label={LABEL}
        aria-expanded={open}
        title={LABEL}
        className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre before:absolute before:-inset-1.5 before:rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose [&>svg]:transition-[rotate] [&>svg]:duration-180 [&>svg]:ease-out motion-reduce:[&>svg]:transition-none aria-expanded:[&>svg]:rotate-60"
      >
        <Icon size={18}>{gear}</Icon>
      </button>
      <div
        ref={popoverRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-titre`}
        className="absolute inset-auto m-0 w-max min-w-52 rounded-xl border-2 border-encre bg-surface p-1 text-encre shadow-[3px_3px_0_var(--color-encre)] motion-safe:open:animate-fondu"
      >
        <p id={`${id}-titre`} className="px-2.5 pt-2 pb-1 text-sm font-bold">
          {LABEL}
        </p>
        <fieldset>
          <legend className={LEGEND}>Thème</legend>
          {THEMES.map((item) => (
            <label
              key={item.theme}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg pr-4 pl-2.5 text-sm font-semibold hover:bg-fond"
            >
              {/* Rond vide, coche au trait une fois choisi: la forme dit le choix sans compter sur
                  deux couleurs de fond et d'ombre qu'un mode sombre forcé inverserait à part (D052). */}
              <span className="relative flex shrink-0">
                <input
                  type="radio"
                  name={id}
                  value={item.theme}
                  checked={item.theme === theme}
                  onChange={() => onSelect(item.theme)}
                  className="peer size-5 cursor-pointer appearance-none rounded-full border-2 border-encre bg-surface focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none absolute inset-0 m-auto size-3 text-encre opacity-0 peer-checked:opacity-100"
                >
                  <path d="m4 12.5 5 5L20 6.5" />
                </svg>
              </span>
              <Icon size={18}>{item.icon}</Icon>
              {item.label}
            </label>
          ))}
        </fieldset>
        {/* Écran bas (paysage d'un téléphone): les deux bascules côte à côte, pour que le menu tienne. */}
        <fieldset className="mt-1 [@media(height<26rem)]:grid [@media(height<26rem)]:grid-cols-2">
          <legend className={LEGEND}>Affichage</legend>
          <Switch label="Créneaux libres" checked={freeBands} onChange={onToggleFreeBands} />
          <Switch label="Dino+" checked={dinoPlus} onChange={onToggleDinoPlus} />
        </fieldset>
        {/* Trait de séparation sur toute la largeur du menu, puis le bouton à contour. */}
        <div className="-mx-1 mt-1 border-t-2 border-encre px-1 pt-1">
          <button
            type="button"
            onClick={() => logout()}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-encre px-4 text-sm font-semibold hover:bg-fond focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
          >
            <Icon size={18}>
              <path d="m16 17 5-5-5-5M21 12H9m0 9H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            </Icon>
            Se déconnecter
          </button>
        </div>
      </div>
    </>
  );
}
