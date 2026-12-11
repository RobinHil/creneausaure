import { type ReactNode, useId } from "react";
import { type Install, type InstallGuide } from "../lib/install.ts";
import { useMediaQuery } from "../lib/media.ts";
import { usePopover } from "../lib/usePopover.ts";
import Icon from "./Icon.tsx";

/** Pastille de 36 px, comme le sélecteur de thème; la cible déborde de 4 px: 44 px. */
const PASTILLE =
  "relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-encre bg-surface text-encre before:absolute before:-inset-1.5 before:rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose";

const LABEL = "Installer l'application";

/** Largeur de l'aide, 20rem, ramenée à l'écran moins 24 px. */
const HELP_WIDTH = 320;

/**
 * Écran bas et assez large (mobile en paysage): l'aide passe sur deux colonnes de 36rem,
 * installer à gauche et désinstaller à droite, pour tenir en hauteur.
 */
const SPLIT_QUERY = "(max-height: 30rem) and (min-width: 38rem)";
const SPLIT_WIDTH = 576;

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

/** Désinstaller depuis l'écran d'accueil d'Android, quel que soit le navigateur. */
const ANDROID_UNINSTALL = [
  <>Restez appuyé sur l'icône Créneausaure de l'écran d'accueil.</>,
  <>Choisissez Désinstaller ou Supprimer, ou faites-la glisser jusqu'à Désinstaller.</>,
];

/** Installer par le menu de Chrome, quand il ne propose pas sa boîte. */
const CHROME_INSTALL = [
  <>
    Cliquez sur Installer, à droite de la barre d'adresse, ou ouvrez le menu à trois points, puis
    Caster, enregistrer et partager.
  </>,
  <>Choisissez Installer la page en tant qu'appli, puis Installer.</>,
];

/**
 * Étapes de chaque navigateur pour installer, une note sous la liste, puis les étapes
 * pour désinstaller (absentes là où l'installation n'est pas proposée).
 */
const GUIDES: Record<InstallGuide, { steps: ReactNode[]; note?: string; uninstall: ReactNode[] }> =
  {
    ios: {
      steps: [
        <>
          Touchez Partager {share}, en bas ou en haut de l'écran, ou dans le menu à trois points.
        </>,
        <>Choisissez Sur l'écran d'accueil, puis Ajouter.</>,
      ],
      note: "L'icône a sa propre mémoire: retapez le mot de passe une fois à son premier lancement.",
      uninstall: [
        <>Restez appuyé sur l'icône Créneausaure de l'écran d'accueil.</>,
        <>Choisissez Supprimer le signet, ou Supprimer l'app, puis confirmez.</>,
      ],
    },
    "safari-mac": {
      steps: [<>Ouvrez le menu Fichier.</>, <>Choisissez Ajouter au Dock, puis Ajouter.</>],
      note: "Avec macOS 14 Sonoma et plus.",
      uninstall: [
        <>Dans le Finder, choisissez Aller, puis Départ, et ouvrez le dossier Applications.</>,
        <>Glissez Créneausaure dans la Corbeille.</>,
      ],
    },
    "firefox-android": {
      steps: [
        <>Ouvrez le menu de Firefox, à trois points.</>,
        <>Choisissez Ajouter à l'écran d'accueil, ou Installer selon la version.</>,
      ],
      uninstall: ANDROID_UNINSTALL,
    },
    "firefox-windows": {
      steps: [
        <>
          Dans la barre d'adresse, cliquez sur l'icône Ajouter l'onglet à la barre des tâches
          (Firefox 143 et plus).
        </>,
      ],
      note: "Sans cette icône, ouvrez la page dans Edge ou Chrome pour l'installer.",
      uninstall: [
        <>
          Dans la fenêtre de Créneausaure, cliquez sur l'icône Retirer l'onglet de la barre des
          tâches, dans la barre d'adresse.
        </>,
      ],
    },
    samsung: {
      steps: [
        <>Ouvrez le menu, à trois traits.</>,
        <>Choisissez Ajouter la page à, puis Écran d'accueil.</>,
      ],
      uninstall: ANDROID_UNINSTALL,
    },
    "chromium-android": {
      steps: [
        <>Ouvrez le menu du navigateur, à trois points ou à trois traits.</>,
        <>Choisissez Ajouter à l'écran d'accueil, ou Ajouter au téléphone, puis Installer.</>,
      ],
      note: "Si le menu ne le propose pas, Créneausaure est sans doute déjà installée.",
      uninstall: ANDROID_UNINSTALL,
    },
    chrome: {
      steps: CHROME_INSTALL,
      note: "Si Chrome ne le propose pas, Créneausaure est sans doute déjà installée.",
      uninstall: [
        <>Ouvrez Créneausaure installée, puis le menu à trois points de sa fenêtre.</>,
        <>Choisissez Désinstaller Créneausaure, puis Supprimer.</>,
      ],
    },
    chromeos: {
      steps: CHROME_INSTALL,
      note: "Si Chrome ne le propose pas, Créneausaure est sans doute déjà installée.",
      uninstall: [
        <>Dans le lanceur, faites un clic droit sur l'icône Créneausaure.</>,
        <>Choisissez Désinstaller, puis confirmez.</>,
      ],
    },
    edge: {
      steps: [
        <>
          Cliquez sur Installer, à droite de la barre d'adresse, ou ouvrez le menu à trois points,
          puis Applications.
        </>,
        <>Choisissez Installer ce site en tant qu'application, puis Installer.</>,
      ],
      note: "Si Edge ne le propose pas, Créneausaure est sans doute déjà installée.",
      uninstall: [
        <>Ouvrez edge://apps dans un nouvel onglet.</>,
        <>Sous Créneausaure, choisissez Détails, puis Désinstaller.</>,
      ],
    },
    unsupported: {
      steps: [],
      note: "Ce navigateur ne propose pas l'installation. Ouvrez la page dans Chrome ou Edge, ou dans Safari sur Mac, pour l'installer.",
      uninstall: [],
    },
  };

/** Liste numérotée des étapes, pastilles encre. */
function Steps({ steps }: { steps: ReactNode[] }) {
  return (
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
  );
}

/** Aide d'installation: pastille qui ouvre la marche à suivre de ce navigateur. */
function GuideButton({ guide }: { guide: InstallGuide }) {
  const id = useId();
  const { steps, note, uninstall } = GUIDES[guide];
  const split = useMediaQuery(SPLIT_QUERY) && uninstall.length > 0;
  const { buttonRef, popoverRef, open } = usePopover(split ? SPLIT_WIDTH : HELP_WIDTH);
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
        className={`absolute inset-auto m-0 rounded-xl border-2 border-encre bg-surface px-4 pt-3 pb-3.5 text-sm text-encre shadow-[3px_3px_0_var(--color-encre)] motion-safe:open:animate-fondu ${split ? "w-[36rem] grid-cols-2 gap-x-6 open:grid" : "w-[min(20rem,calc(100%-24px))]"}`}
      >
        <div>
          <p id={`${id}-titre`} className="font-bold">
            Installer Créneausaure
          </p>
          {steps.length > 0 && <Steps steps={steps} />}
          {note && <p className="mt-2 text-[13px] text-encre-douce">{note}</p>}
        </div>
        {uninstall.length > 0 && (
          <div className={split ? "" : "mt-3"}>
            <p className="font-bold">Désinstaller</p>
            <Steps steps={uninstall} />
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Bouton discret d'installation, à côté du sélecteur de thème: il ouvre la boîte du
 * navigateur quand celui-ci la permet (Chrome, Edge), sinon l'aide de ce navigateur,
 * qui dit aussi comment désinstaller. Rien dans l'application installée.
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
