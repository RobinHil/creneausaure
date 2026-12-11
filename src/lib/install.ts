import { useEffect, useState } from "react";
import { useMediaQuery } from "./media.ts";

/**
 * Marche à suivre pour installer la page à la main, selon le navigateur: iPhone et iPad
 * (tout navigateur, menu Partager), Safari macOS (Ajouter au Dock), Firefox Android,
 * Firefox Windows (barre des tâches), Samsung Internet, ou installation non proposée.
 */
export type InstallGuide =
  "ios" | "safari-mac" | "firefox-android" | "firefox-windows" | "samsung" | "unsupported";

/**
 * Aide à afficher pour ce navigateur, ou null quand l'installation passe par la boîte du
 * navigateur (`beforeinstallprompt`): Chrome, Edge et les autres Chromium n'en ont pas
 * besoin, et sans l'événement l'application y est déjà installée ou pas installable.
 */
export function installGuide(userAgent: string, maxTouchPoints: number): InstallGuide | null {
  // iPadOS se présente comme un Mac: seul l'écran tactile le trahit.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    return "ios";
  }
  if (/SamsungBrowser\//.test(userAgent)) return "samsung";
  if (/Firefox\//.test(userAgent)) {
    if (/Android/.test(userAgent)) return "firefox-android";
    return /Windows/.test(userAgent) ? "firefox-windows" : "unsupported";
  }
  const safari = /Macintosh.*Version\/(\d+)[\d.]* Safari\//.exec(userAgent);
  if (safari && !/Chrome|Chromium|Edg\//.test(userAgent)) {
    // Ajouter au Dock: Safari 17, macOS 14 Sonoma et plus.
    return Number(safari[1]) >= 17 ? "safari-mac" : "unsupported";
  }
  return null;
}

/** Événement `beforeinstallprompt` de Chromium, absent des types du DOM. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Page ouverte comme application installée: écran d'accueil, Dock ou fenêtre à part. */
export const STANDALONE_QUERY = "(display-mode: standalone), (display-mode: fullscreen)";

/** Hors navigateur (rendu des tests unitaires), ni aide ni écran d'accueil. */
const inBrowser = typeof window !== "undefined";

/** Événement capté en tête de page, écran de mot de passe compris, avant le montage. */
type EarlyWindow = Window & { creneausaureInstall?: BeforeInstallPromptEvent };
const early = () => (inBrowser ? (window as EarlyWindow) : null);

export type Install =
  { kind: "prompt"; prompt: () => void } | { kind: "guide"; guide: InstallGuide } | null;

/**
 * Ce que propose le bouton d'installation: la boîte du navigateur dès que celui-ci la
 * permet, sinon l'aide de ce navigateur, rien dans l'application installée ni une fois
 * l'installation faite (`appinstalled`).
 */
export function useInstall(): Install {
  // Repli d'iOS pour une icône d'écran d'accueil: navigator.standalone.
  const standalone =
    useMediaQuery(STANDALONE_QUERY) ||
    (inBrowser && (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    () => early()?.creneausaureInstall ?? null,
  );
  const [installed, setInstalled] = useState(false);
  const [guide] = useState(() =>
    inBrowser ? installGuide(navigator.userAgent, navigator.maxTouchPoints) : null,
  );

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      // Sans cela, Chrome mobile afficherait aussi sa propre incitation.
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      delete early()!.creneausaureInstall;
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone || installed) return null;
  if (deferred) {
    return {
      kind: "prompt",
      // Une boîte par événement: le navigateur en renvoie un autre s'il la propose encore.
      prompt: () => {
        delete early()!.creneausaureInstall;
        setDeferred(null);
        void deferred.prompt();
      },
    };
  }
  return guide ? { kind: "guide", guide } : null;
}
