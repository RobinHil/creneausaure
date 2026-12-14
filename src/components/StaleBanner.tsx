import type { CSSProperties } from "react";
import type { Species } from "../lib/drawDinos.ts";
import { Dino } from "./Dinos.tsx";

interface StaleBannerProps {
  /** "7 déc. à 00:31", date de la dernière mise à jour réussie */
  updatedOn: string;
  /** Dino tiré pour l'écran, inquiet */
  dino?: Species;
  className?: string;
  style?: CSSProperties;
}

/** Bandeau citron sous l'en-tête quand les données ont plus de 36 heures (parcours 11). */
export default function StaleBanner({ updatedOn, dino, className = "", style }: StaleBannerProps) {
  return (
    <div className={className} style={style}>
      <div
        role="status"
        className="flex items-center gap-2 rounded-[10px] border-2 border-alerte-encre bg-alerte px-2.5 py-2 text-[13px] font-semibold text-alerte-encre"
      >
        {dino && (
          <Dino species={dino} slot="stale" humeur="inquiet" className="size-[30px] shrink-0" />
        )}
        <p>{`Données du ${updatedOn}: Zeus boude peut-être.`}</p>
      </div>
    </div>
  );
}
