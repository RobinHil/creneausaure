import type { Species } from "../lib/drawDinos.ts";
import { DinoPlace } from "./DinoSpots.tsx";

interface EmptyStateProps {
  /** Grand dino tiré pour l'écran, endormi */
  dino?: Species;
  /** Seule classe affichée par le filtre des têtes (D048), sinon les deux */
  only?: string;
}

/**
 * Jour sans cours pour les deux classes, ou pour la seule affichée: grand dino endormi, à la
 * mesure de la hauteur que l'écran laisse à l'axe (100 à 200 px, au plus 60 % de la largeur),
 * le tout centré sans descendre sous la hauteur de son contenu (paysage).
 */
export default function EmptyState({ dino, only }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center py-4 text-center">
      <span className="min-h-0 flex-1" />
      <DinoPlace
        species={dino}
        slot="empty"
        humeur="endormi"
        className="dino-place-full max-h-[200px] min-h-[100px] w-full max-w-[400px] flex-[2_1_0] items-end [--dino-max:200px]"
      />
      <p className="mt-3 font-titre text-[22px] leading-[1.05]">Rien aujourd'hui.</p>
      <p className="mt-3 text-sm text-encre-douce">
        {only
          ? `Le créneausaure fait la sieste, ${only} n'a pas cours.`
          : "Le créneausaure fait la sieste, ni cyber ni dev n'a cours."}
      </p>
      <span className="min-h-0 flex-1" />
    </div>
  );
}
