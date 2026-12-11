import { PX_PER_MINUTE } from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import { Dino } from "./Dinos.tsx";

/**
 * Hauteur d'une journée de cours, 8:00 à 20:00 (619 px): sur l'axe entier jusqu'à minuit,
 * le dino centré tomberait sous le bas d'un écran de téléphone.
 */
const EMPTY_HEIGHT = Math.round(12 * 60 * PX_PER_MINUTE);

interface EmptyStateProps {
  /** Grand dino tiré pour l'écran, endormi */
  dino?: Species;
}

/** Jour sans cours pour les deux classes: grand dino endormi centré sur la hauteur d'une journée. */
export default function EmptyState({ dino }: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 text-center"
      style={{ height: EMPTY_HEIGHT }}
    >
      {dino && (
        <span aria-hidden="true" className="flex size-[150px]">
          <Dino species={dino} humeur="endormi" className="size-full" />
        </span>
      )}
      <p className="font-titre text-[22px] leading-[1.05]">Rien aujourd'hui.</p>
      <p className="text-sm text-encre-douce">
        Le créneausaure fait la sieste, ni cyber ni dev n'a cours.
      </p>
    </div>
  );
}
