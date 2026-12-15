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
  /**
   * Dino tiré, à gauche du libellé: content tant que la classe est affichée, endormi quand la
   * tête est grisée (classe masquée par le filtre, jour sans objet)
   */
  dino?: Species;
  /** Jour de la tête, en vue semaine: chaque jour a son dino, donc son sens (D050) */
  date?: string;
  /** Tête d'un jour de la vue semaine: pastille de 28 px dont la cible déborde à 44 px */
  compact?: boolean;
  /** Tête du jour courant de la vue semaine, plein encre: couleurs inversées */
  inverted?: boolean;
  /** Jour où filtrer n'a pas de sens: la tête est grisée et sans effet, avec la raison */
  useless?: Useless | null;
}

/**
 * Dino d'une tête de la vue semaine, à la hauteur du texte de 11 px (1.1em, soit 12 px au
 * moins, comme tout dino): il s'efface seul, avant que le libellé ne perde de la place, quand
 * la rangée est trop étroite pour le loger (requêtes de la rangée, `@container`). La classe
 * seule affichée loge aussi sa croix, d'où un seuil plus large: deux pastilles de 61 px (dino de
 * 12 px, "Cyber" de 31 px, marges et contours) tiennent dans 8.25rem, une de 73 px dans 9.75rem.
 */
const DINO_COMPACT = {
  both: "hidden size-[1.1em] @[8.25rem]:block",
  hidden: "hidden size-[1.1em] @[8.25rem]:block",
  useless: "hidden size-[1.1em] @[8.25rem]:block",
  alone: "hidden size-[1.1em] @[9.75rem]:block",
} as const;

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
  date,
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
      {dino && (
        <Dino
          species={dino}
          slot={date ? `class-${schoolClass.id}:${date}` : `class-${schoolClass.id}`}
          humeur={state === "hidden" || state === "useless" ? "endormi" : "content"}
          className={`shrink-0 ${compact ? DINO_COMPACT[state] : "-ml-1.5 size-[26px]"}`}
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
