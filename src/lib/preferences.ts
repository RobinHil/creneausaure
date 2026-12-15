// Vue, thème, créneaux libres et classe filtrée choisis, mémorisés sur l'appareil (docs/SPEC.md, Périmètre, parcours 4, 7 et Modèle de données).
import { CLASSES, type ClassId } from "./snapshot.ts";

export type View = "day" | "week";

const VIEW_KEY = "creneausaure.vue";

/** Vue mémorisée, ou null sans choix valide ni stockage accessible (hors navigateur compris). */
export function readView(): View | null {
  try {
    const value = window.localStorage.getItem(VIEW_KEY);
    return value === "day" || value === "week" ? value : null;
  } catch {
    return null;
  }
}

/** Mémorise la vue; sans stockage, le choix ne vaut que pour cette visite. */
export function saveView(view: View): void {
  try {
    window.localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Stockage refusé (navigation privée, quota, politique du navigateur): rien à signaler.
  }
}

export type Theme = "light" | "dark" | "system";

/** Clé lue aussi par le script de thème en tête de index.html, avant la première peinture. */
export const THEME_KEY = "creneausaure.theme";

/** Thème mémorisé, ou null sans choix valide ni stockage accessible. */
export function readTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" || value === "system" ? value : null;
  } catch {
    return null;
  }
}

/** Mémorise le thème; sans stockage, le choix ne vaut que pour cette visite. */
export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Stockage refusé: le thème s'applique quand même jusqu'à la fermeture.
  }
}

const FREE_BANDS_KEY = "creneausaure.libres";

/** Bandes des créneaux libres affichées: oui sauf si elles ont été masquées sur l'appareil. */
export function readFreeBands(): boolean {
  try {
    return window.localStorage.getItem(FREE_BANDS_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Mémorise l'affichage des bandes libres; sans stockage, le choix ne vaut que pour cette visite. */
export function saveFreeBands(shown: boolean): void {
  try {
    window.localStorage.setItem(FREE_BANDS_KEY, shown ? "on" : "off");
  } catch {
    // Stockage refusé: le choix s'applique quand même jusqu'à la fermeture.
  }
}

const DINO_PLUS_KEY = "creneausaure.dinoplus";

/** Dino+ (tous les dinos): oui sauf si le réglage a été désactivé sur l'appareil (D062). */
export function readDinoPlus(): boolean {
  try {
    return window.localStorage.getItem(DINO_PLUS_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Mémorise Dino+; sans stockage, le choix ne vaut que pour cette visite. */
export function saveDinoPlus(on: boolean): void {
  try {
    window.localStorage.setItem(DINO_PLUS_KEY, on ? "on" : "off");
  } catch {
    // Stockage refusé: le choix s'applique quand même jusqu'à la fermeture.
  }
}

/** Classe seule affichée par le filtre des têtes de colonnes, ou null pour les deux (D048). */
export type ClassFilter = ClassId | null;

const CLASS_KEY = "creneausaure.classe";

/** Classe filtrée mémorisée; les deux classes sans choix valide ni stockage accessible. */
export function readClassFilter(): ClassFilter {
  try {
    const value = window.localStorage.getItem(CLASS_KEY);
    return CLASSES.find((c) => c.id === value)?.id ?? null;
  } catch {
    return null;
  }
}

/** Mémorise le filtre ("deux" sans filtre); sans stockage, il ne vaut que pour cette visite. */
export function saveClassFilter(filter: ClassFilter): void {
  try {
    window.localStorage.setItem(CLASS_KEY, filter ?? "deux");
  } catch {
    // Stockage refusé: le filtre s'applique quand même jusqu'à la fermeture.
  }
}
