// Vue et thème choisis, mémorisés sur l'appareil (docs/SPEC.md, Périmètre, parcours 7 et Modèle de données).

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
