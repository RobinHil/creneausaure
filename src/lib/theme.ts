// Thème Clair, Sombre ou Système: attribut data-theme de <html>, posé avant la première
// peinture par le script en tête de index.html, puis tenu ici (D030).
import { useEffect, useState } from "react";
import { type Theme, readTheme, saveTheme } from "./preferences.ts";

export const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Thème appliqué: le choix, ou celui du système pour Système. */
export function resolveTheme(theme: Theme, systemDark: boolean): "light" | "dark" {
  return theme === "system" ? (systemDark ? "dark" : "light") : theme;
}

/**
 * Pose le thème sur <html> et sur les deux theme-color de index.html: Système leur rend leur
 * media query, un choix fixe ne garde que la sienne. Même règle que le script de index.html.
 */
export function applyTheme(theme: Theme, root: HTMLElement, systemDark: boolean): void {
  root.dataset.themeChoice = theme;
  root.dataset.theme = resolveTheme(theme, systemDark);
  for (const meta of root.querySelectorAll<HTMLMetaElement>("meta[data-theme-color]")) {
    const own = meta.dataset.themeColor;
    meta.media =
      theme === "system" ? `(prefers-color-scheme: ${own})` : theme === own ? "all" : "not all";
  }
}

/**
 * Change de thème d'un coup: les transitions de couleur sont suspendues le temps du
 * changement, pour qu'aucun contrôle ne rejoigne le nouveau thème après le reste de la page.
 */
function switchTheme(theme: Theme, systemDark: boolean): void {
  const root = document.documentElement;
  root.setAttribute("data-theme-switching", "");
  applyTheme(theme, root, systemDark);
  // Styles recalculés sans transition avant de rendre les transitions.
  void getComputedStyle(root).color;
  requestAnimationFrame(() => root.removeAttribute("data-theme-switching"));
}

/** Thème choisi et son sélecteur; Système suit le système tant que la page est ouverte. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => readTheme() ?? "system");
  useEffect(() => {
    const system = window.matchMedia(DARK_QUERY);
    switchTheme(theme, system.matches);
    if (theme !== "system") return;
    const follow = () => switchTheme("system", system.matches);
    system.addEventListener("change", follow);
    return () => system.removeEventListener("change", follow);
  }, [theme]);
  const choose = (next: Theme) => {
    setTheme(next);
    saveTheme(next);
  };
  return [theme, choose];
}
