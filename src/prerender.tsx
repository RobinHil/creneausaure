// Rendu hors de l'application: vite.config.ts l'importe au build pour remplir #root,
// scripts/encrypt.ts pour placer les dinos du gardien dans l'écran de mot de passe.
import { renderToStaticMarkup } from "react-dom/server";
import { Dino } from "./components/Dinos.tsx";
import LoadingScreen from "./components/LoadingScreen.tsx";
import { SPECIES } from "./lib/drawDinos.ts";

/** HTML statique de l'attente, peint dès le déchiffrement, avant le montage de React. */
export function loadingScreenHtml(): string {
  return renderToStaticMarkup(<LoadingScreen />, { identifierPrefix: "attente-" });
}

/**
 * Les sept gardiens possibles de l'écran de mot de passe, cachés, chacun content et inquiet;
 * le gabarit en montre un au hasard et passe à l'inquiet après un mauvais mot de passe.
 * Un seul rendu, au préfixe d'identifiants propre: les clipPath restent uniques sur la page,
 * même si une autre sortie de `renderToStaticMarkup` y est posée.
 */
export function guardDinosHtml(): string {
  return renderToStaticMarkup(
    <>
      {SPECIES.map((species) => (
        <span key={species} data-guard-dino={species} hidden>
          <Dino species={species} humeur="content" className="content" />
          <Dino species={species} humeur="inquiet" className="inquiet" />
        </span>
      ))}
    </>,
    { identifierPrefix: "gardiens-" },
  );
}
