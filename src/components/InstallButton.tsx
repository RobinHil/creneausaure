import { type ReactNode, useId } from "react";
import { type Install, type InstallGuide } from "../lib/install.ts";
import { usePopover } from "../lib/usePopover.ts";
import Icon from "./Icon.tsx";

/** Pastille de 36 px, comme le sélecteur de thème; la cible déborde de 4 px: 44 px. */
const PASTILLE =
  "relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre before:absolute before:-inset-1.5 before:rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose";

const LABEL = "Installer l'application";

/** Largeur de l'aide, 20rem, ramenée à l'écran moins 24 px. */
const HELP_WIDTH = 320;

const download = (
  <Icon size={16}>
    <path d="M12 15V3m9 12v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5" />
  </Icon>
);

/** Icône Partager d'iOS, reprise dans le texte pour la reconnaître. */
const share = (
  <span className="inline-flex translate-y-0.5 text-encre-douce">
    <Icon size={15}>
      <path d="M12 2v13m4-9-4-4-4 4m-4 6v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    </Icon>
  </span>
);

/** Étapes de chaque navigateur, et une note sous la liste. */
const GUIDES: Record<InstallGuide, { steps: ReactNode[]; note?: string }> = {
  ios: {
    steps: [
      <>Touchez Partager {share}, en bas ou en haut de l'écran, ou dans le menu à trois points.</>,
      <>Choisissez Sur l'écran d'accueil, puis Ajouter.</>,
    ],
    note: "L'icône a sa propre mémoire: retapez le mot de passe une fois à son premier lancement.",
  },
  "safari-mac": {
    steps: [<>Ouvrez le menu Fichier.</>, <>Choisissez Ajouter au Dock, puis Ajouter.</>],
    note: "Avec macOS 14 Sonoma et plus.",
  },
  "firefox-android": {
    steps: [
      <>Ouvrez le menu de Firefox, à trois points.</>,
      <>Choisissez Ajouter à l'écran d'accueil, ou Installer selon la version.</>,
    ],
  },
  "firefox-windows": {
    steps: [
      <>
        Dans la barre d'adresse, cliquez sur l'icône Ajouter à la barre des tâches (Firefox 143 et
        plus).
      </>,
    ],
    note: "Sans cette icône, ouvrez la page dans Edge ou Chrome pour l'installer.",
  },
  samsung: {
    steps: [
      <>Ouvrez le menu, à trois traits.</>,
      <>Choisissez Ajouter la page à, puis Écran d'accueil.</>,
    ],
  },
  unsupported: {
    steps: [],
    note: "Ce navigateur ne propose pas l'installation. Ouvrez la page dans Chrome ou Edge, ou dans Safari sur Mac, pour l'installer.",
  },
};

/** Aide d'installation: pastille qui ouvre la marche à suivre de ce navigateur. */
function GuideButton({ guide }: { guide: InstallGuide }) {
  const id = useId();
  const { buttonRef, popoverRef, open } = usePopover(HELP_WIDTH);
  const { steps, note } = GUIDES[guide];
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        aria-label={LABEL}
        aria-expanded={open}
        title={LABEL}
        className={PASTILLE}
      >
        {download}
      </button>
      <div
        ref={popoverRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-titre`}
        className="absolute inset-auto m-0 w-[min(20rem,calc(100%-24px))] rounded-xl border-2 border-encre bg-surface px-4 pt-3 pb-3.5 text-sm text-encre shadow-[3px_3px_0_var(--color-encre)] motion-safe:open:animate-fondu"
      >
        <p id={`${id}-titre`} className="font-bold">
          Installer Créneausaure
        </p>
        {steps.length > 0 && (
          <ol className="mt-2 flex flex-col gap-1.5">
            {steps.map((step, index) => (
              <li key={index} className="flex gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-encre text-[11px] font-bold text-surface">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
        {note && <p className="mt-2 text-[13px] text-encre-douce">{note}</p>}
      </div>
    </>
  );
}

/**
 * Bouton discret d'installation, à côté du sélecteur de thème: il ouvre la boîte du
 * navigateur quand celui-ci la permet (Chrome, Edge), sinon l'aide de ce navigateur.
 * Rien dans l'application installée.
 */
export default function InstallButton({ install }: { install: Install }) {
  if (!install) return null;
  if (install.kind === "guide") return <GuideButton guide={install.guide} />;
  return (
    <button
      type="button"
      aria-label={LABEL}
      title={LABEL}
      onClick={install.prompt}
      className={PASTILLE}
    >
      {download}
    </button>
  );
}
