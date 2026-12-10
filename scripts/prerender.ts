// HTML statique de src/prerender.tsx placé dans une page à la place d'un repère: attente de
// index.html (D011) au build, dinos du gardien du gabarit StaticCrypt (D013) au chiffrement.
import { runnerImport } from "vite";

/** Exports de src/prerender.tsx, que la config des scripts ne compile pas (pas de JSX). */
interface Prerender {
  loadingScreenHtml: () => string;
  guardDinosHtml: () => string;
}

/** Remplace `marker` dans `html` par le rendu de `render`; échoue si le repère manque. */
export async function insertPrerendered(
  html: string,
  marker: string,
  render: (prerender: Prerender) => string,
  { root, source }: { root: string; source: string },
): Promise<string> {
  if (!html.includes(marker)) throw new Error(`${source}: ${marker} introuvable`);
  const { module } = await runnerImport<Prerender>("/src/prerender.tsx", {
    root,
    configFile: false,
    logLevel: "warn",
  });
  // Fonction de remplacement: un "$" du HTML ne doit pas être lu comme un motif.
  return html.replace(marker, () => render(module));
}
