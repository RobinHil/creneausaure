// Vue choisie, mémorisée sur l'appareil (docs/SPEC.md, parcours 7 et Modèle de données).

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
