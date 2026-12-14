import type { Species } from "../lib/drawDinos.ts";
import type { ClassFilter } from "../lib/preferences.ts";
import type { ClassId, SchoolClass } from "../lib/snapshot.ts";
import type { Useless } from "../lib/uselessFilter.ts";
import { Dino } from "./Dinos.tsx";
import Icon from "./Icon.tsx";

interface ClassToggleProps {
  schoolClass: SchoolClass;
  filter: ClassFilter;
  /** Bascule du filtre sur cette classe: seule affichée, ou retour aux deux (D048) */
  onToggle: (id: ClassId) => void;
  /** Tête de colonne de la vue jour: dino tiré, montré tant que la classe est affichée */
  dino?: Species;
  /** Tête d'un jour de la vue semaine: pastille de 28 px dont la cible déborde à 44 px */
  compact?: boolean;
  /** Tête du jour courant de la vue semaine, plein encre: couleurs inversées */
  inverted?: boolean;
  /** Jour où filtrer n'a pas de sens: la tête est grisée et sans effet, avec la raison */
  useless?: Useless | null;
}

/** Raison dite par le nom accessible d'une tête grisée. */
const WHY: Record<Useless, string> = {
  empty: "aucun cours ce jour",
  same: "les deux classes ont le même programme",
};

/**
 * Rangée des périodes d'une seule classe, sur toute la largeur: les deux colonnes de
 * `PeriodRow` et la colonne de sa classe cèdent la place.
 */
export const SINGLE_PERIOD_ROW = "grid-cols-1! [&>li]:col-start-1";

/** Croix Lucide (`x`): la classe seule affichée se retire en la touchant de nouveau. */
const cross = <path d="M18 6 6 18M6 6l12 12" />;

/** Œil barré Lucide (`eye-off`): classe masquée par le filtre. */
const eyeOff = (
  <>
    <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
    <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
    <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
    <path d="m2 2 20 20" />
  </>
);

/** Couleurs de chaque état, sur le fond de la page ou dans la tête plein encre du jour courant. */
const COLORS = {
  both: ["border-encre bg-surface text-encre", "border-fond text-fond"],
  alone: ["border-encre bg-encre text-fond", "border-fond bg-fond text-encre"],
  hidden: [
    "border-dashed border-encre-douce text-encre-douce",
    "border-dashed border-fond text-fond",
  ],
  // Filtre sans objet: les mêmes tirets que la classe masquée, sans œil ni mention.
  useless: [
    "border-dashed border-encre-douce text-encre-douce",
    "border-dashed border-fond text-fond",
  ],
} as const;

/**
 * Tête de classe à bascule (`aria-pressed`), annoncée "Afficher seulement Cyber": la toucher
 * n'affiche que cette classe, la retoucher rend les deux. Filtre actif, la classe seule est
 * pleine encre, "Cyber seul" suivi d'une croix, l'autre en tirets, "Dev masqué" derrière un
 * œil barré ("masqué" s'efface d'une rangée de moins de 18rem, 320 px): on voit qu'une
 * classe manque et comment la retrouver. Le libellé visible reste
 * dans le nom accessible; "seul" et "masqué" ne doublent pas l'état que dit `aria-pressed`.
 * Un jour sans objet (jour vide ou mêmes cours pour toutes les classes), la tête reste là,
 * grisée en tirets `encre-douce` (4.5:1 sur la page), `aria-disabled` plutôt que `disabled`:
 * elle garde le focus clavier et le lecteur d'écran l'annonce "indisponible" avec sa raison;
 * toucher, Entrée ou Espace n'ont aucun effet. Même gabarit que l'état "deux classes".
 */
export default function ClassToggle({
  schoolClass,
  filter,
  onToggle,
  dino,
  compact = false,
  inverted = false,
  useless = null,
}: ClassToggleProps) {
  const state = useless
    ? "useless"
    : filter === null
      ? "both"
      : filter === schoolClass.id
        ? "alone"
        : "hidden";
  const colors = COLORS[state][inverted ? 1 : 0];
  const size = compact
    ? // Pastille de 28 px; la cible déborde de 10 px en haut et en bas du contour: 44 px.
      "h-7 justify-center gap-0.5 px-1.5 text-[11px] before:absolute before:-inset-x-0.5 before:-inset-y-2.5"
    : "h-11 gap-1.5 px-3 text-sm";
  return (
    <button
      type="button"
      aria-pressed={state === "alone"}
      aria-disabled={useless ? true : undefined}
      aria-label={
        useless ? `${schoolClass.label}, filtre indisponible: ${WHY[useless]}` : undefined
      }
      onClick={useless ? undefined : () => onToggle(schoolClass.id)}
      className={`relative flex min-w-0 ${useless ? "cursor-default" : "cursor-pointer"} items-center rounded-full border-2 leading-none font-bold whitespace-nowrap focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-rose ${size} ${colors}`}
    >
      {state === "hidden" && !compact && <Icon size={16}>{eyeOff}</Icon>}
      {dino && state !== "hidden" && (
        <Dino
          species={dino}
          slot={`class-${schoolClass.id}`}
          humeur="content"
          className="-ml-1.5 size-[26px] shrink-0"
        />
      )}
      <span>
        {!useless && <span className="sr-only">Afficher seulement </span>}
        {schoolClass.label}
        {!compact && (state === "alone" || state === "hidden") && (
          <span
            aria-hidden="true"
            className={state === "hidden" ? "hidden @[18rem]:inline" : undefined}
          >
            {state === "alone" ? " seul" : " masqué"}
          </span>
        )}
      </span>
      {state === "alone" && (
        // En vue semaine, la croix n'apparaît que si la tête du jour en a la place.
        <span className={`shrink-0 ${compact ? "hidden @[8.5rem]:block" : "ml-auto pl-1"}`}>
          <Icon size={compact ? 10 : 16}>{cross}</Icon>
        </span>
      )}
    </button>
  );
}
