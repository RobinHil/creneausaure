import type { Species } from "../lib/drawDinos.ts";
import { Dino } from "./Dinos.tsx";

interface EmptyStateProps {
  /** Grand dino tiré pour l'écran, endormi */
  dino?: Species;
  /** Seule classe affichée par le filtre des têtes (D048), sinon les deux */
  only?: string;
}

/**
 * Jour sans cours pour les deux classes, ou pour la seule affichée: grand dino endormi centré dans la hauteur que
 * l'écran laisse à l'axe, sans descendre sous la hauteur de son contenu (paysage). Sur un
 * écran de 40rem de haut au plus, le dino passe à 100 px pour tenir sous l'en-tête et le
 * bandeau des données périmées sans défiler.
 */
export default function EmptyState({ dino, only }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
      {dino && (
        <span
          aria-hidden="true"
          className="flex size-[150px] [@media(max-height:40rem)]:size-[100px]"
        >
          <Dino species={dino} humeur="endormi" className="size-full" />
        </span>
      )}
      <p className="font-titre text-[22px] leading-[1.05]">Rien aujourd'hui.</p>
      <p className="text-sm text-encre-douce">
        {only
          ? `Le créneausaure fait la sieste, ${only} n'a pas cours.`
          : "Le créneausaure fait la sieste, ni cyber ni dev n'a cours."}
      </p>
    </div>
  );
}
