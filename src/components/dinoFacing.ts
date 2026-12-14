import { createContext } from "react";
import type { FacingSeed } from "../lib/drawDinos.ts";

/**
 * Graine du sens des dinos de la page (D050), posée par l'application. Sans elle (HTML
 * statique de l'attente et du gardien), les dinos restent à l'endroit: leur page les retourne
 * au hasard par script.
 */
export const DinoFacing = createContext<FacingSeed | null>(null);
