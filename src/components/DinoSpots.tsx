import type { CSSProperties } from "react";
import type { DinoSpot, SpotColumn } from "../lib/dinoSpots.ts";
import type { Species } from "../lib/drawDinos.ts";
import type { Mood } from "../lib/mood.ts";
import { Dino } from "./Dinos.tsx";

interface DinoPlaceProps {
  species?: Species;
  /** Clé de l'emplacement fixe, qui lui garde son sens (Dino); sinon celui du dino monté */
  slot?: string;
  humeur?: Mood;
  /** Position et taille de la place, et alignement du dino s'il n'est pas centré */
  className?: string;
  style?: CSSProperties;
}

/**
 * Place décorative où un dino tiré prend la taille que la place lui laisse (`dino-place`,
 * src/index.css), ou disparaît si elle est trop petite. Rien sans dino tiré.
 */
export function DinoPlace({
  species,
  slot,
  humeur = "content",
  className = "",
  style,
}: DinoPlaceProps) {
  if (!species) return null;
  return (
    <span aria-hidden="true" className={`dino-place ${className}`} style={style}>
      <Dino species={species} slot={slot} humeur={humeur} />
    </span>
  );
}

/** Colonne d'une place: les deux classes, ou l'une d'elles, avec l'écart de 8 px entre elles. */
const COLUMNS: Record<SpotColumn, string> = {
  both: "inset-x-0",
  0: "left-0 w-[calc(50%-4px)]",
  1: "right-0 w-[calc(50%-4px)]",
};

/**
 * Place latérale (D065): de 8 px du bord de la bande à `reach` px de sa ligne médiane, la
 * largeur que le CSS tire de celle de la bande.
 */
function sideStyle({ side, reach }: DinoSpot): CSSProperties {
  if (!side || reach === undefined) return {};
  const inner = `calc(50% + ${reach}px)`;
  return side === "left" ? { left: 8, right: inner } : { right: 8, left: inner };
}

interface DinoSpotsProps {
  /** Places du jour (dinoSpots), de haut en bas */
  spots: readonly DinoSpot[];
  /** Dino tiré pour chaque place, dans le même ordre */
  dinos: readonly Species[];
  /** Taille maximale d'un dino, plus petite dans les colonnes étroites de la vue semaine */
  max: number;
}

/**
 * Dinos des places libres d'un jour, dans la zone des colonnes de son axe: sous les cartes
 * et la ligne de l'heure, au-dessus des bandes libres.
 */
export default function DinoSpots({ spots, dinos, max }: DinoSpotsProps) {
  return spots.map((spot, i) => (
    <DinoPlace
      key={spot.key}
      species={dinos[i]}
      slot={spot.key}
      humeur="content"
      className={`absolute ${spot.side ? "" : COLUMNS[spot.column]}`}
      style={
        {
          top: spot.top,
          height: spot.height,
          ...sideStyle(spot),
          "--dino-max": `${max}px`,
        } as CSSProperties
      }
    />
  ));
}
