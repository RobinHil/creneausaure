// Rendu au build, hors de l'application: vite.config.ts l'importe pour remplir #root.
import { renderToStaticMarkup } from "react-dom/server";
import LoadingScreen from "./components/LoadingScreen.tsx";

/** HTML statique de l'attente, peint dès le déchiffrement, avant le montage de React. */
export function loadingScreenHtml(): string {
  return renderToStaticMarkup(<LoadingScreen />);
}
