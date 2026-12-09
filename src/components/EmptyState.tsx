import { AXIS_HEIGHT } from "../lib/dayLayout.ts";
import type { Species } from "../lib/drawDinos.ts";
import { Dino } from "./Dinos.tsx";

interface EmptyStateProps {
  /** Grand dino tiré pour l'écran, endormi */
  dino?: Species;
}

/** Jour sans cours pour les deux classes: grand dino endormi centré sur la hauteur de l'axe. */
export default function EmptyState({ dino }: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 text-center"
      style={{ height: AXIS_HEIGHT }}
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
