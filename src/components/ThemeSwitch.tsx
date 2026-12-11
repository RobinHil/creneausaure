import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { logout } from "../lib/logout.ts";
import type { Theme } from "../lib/preferences.ts";

interface ThemeSwitchProps {
  theme: Theme;
  onSelect: (theme: Theme) => void;
}

/** Icône Lucide au trait, en currentColor. */
function Icon({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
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

/**
 * Petit bouton rond à l'icône du thème choisi, qui ouvre un menu de trois boutons radio
 * (Clair, Sombre, Système), suivis du bouton de déconnexion, rangé là pour ne pas ajouter
 * de contrôle à la ligne de l'en-tête (D033). Popover natif: Échap et un tap dehors le ferment, le focus
 * revient au bouton. Posé sous le bouton, aligné sur son bord droit, il défile avec la page.
 */
export default function ThemeSwitch({ theme, onSelect }: ThemeSwitchProps) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const current = THEMES.find((item) => item.theme === theme)!;

  useEffect(() => {
    const menu = menuRef.current!;
    // En position absolue dans la couche du dessus, le menu se place sur la page entière.
    const place = () => {
      const button = buttonRef.current!.getBoundingClientRect();
      menu.style.top = `${button.bottom + window.scrollY + 8}px`;
      menu.style.right = `${document.documentElement.clientWidth - button.right - window.scrollX}px`;
    };
    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === "open") place();
    };
    const onToggle = (event: Event) => setOpen((event as ToggleEvent).newState === "open");
    menu.addEventListener("beforetoggle", onBeforeToggle);
    menu.addEventListener("toggle", onToggle);
    window.addEventListener("resize", place);
    return () => {
      menu.removeEventListener("beforetoggle", onBeforeToggle);
      menu.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", place);
    };
  }, []);

  return (
    <>
      {/* Pastille de 36 px, discrète; la cible déborde de 4 px autour du contour: 44 px. */}
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        aria-label={`Thème: ${current.label}`}
        aria-expanded={open}
        className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre before:absolute before:-inset-1.5 before:rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
      >
        <Icon size={16}>{current.icon}</Icon>
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        className="absolute inset-auto m-0 w-max rounded-xl border-2 border-encre bg-surface p-1 text-encre shadow-[3px_3px_0_var(--color-encre)] motion-safe:open:animate-fondu"
      >
        <fieldset>
          <legend className="px-2.5 pt-1.5 pb-0.5 text-[11px] font-bold text-encre-douce">
            Thème
          </legend>
          {THEMES.map((item) => (
            <label
              key={item.theme}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg pr-4 pl-2.5 text-sm font-semibold hover:bg-fond"
            >
              <input
                type="radio"
                name={id}
                value={item.theme}
                checked={item.theme === theme}
                onChange={() => onSelect(item.theme)}
                className="size-4 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-encre bg-surface checked:bg-encre checked:shadow-[inset_0_0_0_2px_var(--color-surface)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
              />
              <Icon size={18}>{item.icon}</Icon>
              {item.label}
            </label>
          ))}
        </fieldset>
        {/* Bouton à contour, détaché des choix de thème qu'il suit. */}
        <button
          type="button"
          onClick={() => logout()}
          className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-encre px-4 text-sm font-semibold hover:bg-fond focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose"
        >
          <Icon size={18}>
            <path d="m16 17 5-5-5-5M21 12H9m0 9H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          </Icon>
          Se déconnecter
        </button>
      </div>
    </>
  );
}
