// Polices embarquées (D036): sous-ensembles latins de @fontsource (latin de base, lettres
// accentuées, ponctuation), allégés par just fonts dans assets/fonts/ (D038), sous licence
// OFL. src/index.css les déclare pour la page, embeddedFontFaces pour l'écran de mot de
// passe, qui les prête à la page déchiffrée; aucune requête hors de l'origine.
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface EmbeddedFont {
  family: string;
  /** Graisse ou plage de graisses (police variable). */
  weight: string;
  /** Woff2 produit par just fonts, depuis la racine du dépôt; src/index.css le cite. */
  file: string;
  /** Fichier @fontsource d'origine, réduit par just fonts. */
  source: string;
}

export const FONTS = {
  titre: {
    family: "Bagel Fat One",
    weight: "400",
    file: "assets/fonts/bagel-fat-one.woff2",
    source: "@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2",
  },
  sans: {
    family: "Space Grotesk",
    weight: "300 700",
    file: "assets/fonts/space-grotesk.woff2",
    source: "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  },
  mono: {
    family: "Space Mono",
    weight: "400",
    file: "assets/fonts/space-mono.woff2",
    source: "@fontsource/space-mono/files/space-mono-latin-400-normal.woff2",
  },
} satisfies Record<string, EmbeddedFont>;

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Woff2 de la police, en base64. */
async function fontData({ file }: EmbeddedFont): Promise<string> {
  return (await readFile(join(ROOT, file))).toString("base64");
}

/** Règle @font-face de la police, son woff2 intégré en data:. */
function fontFace({ family, weight }: EmbeddedFont, data: string): string {
  return [
    "@font-face {",
    `  font-family: "${family}";`,
    "  font-style: normal;",
    "  font-display: block;",
    `  font-weight: ${weight};`,
    `  src: url(data:font/woff2;base64,${data}) format("woff2");`,
    "}",
  ].join("\n");
}

export interface EmbeddedFontFaces {
  /** Feuille des trois polices, posée une seule fois dans le gabarit. */
  css: string;
  /** Woff2 en base64, pour retirer de la page ceux que le gabarit porte déjà. */
  data: string[];
}

/** Les trois polices du gabarit: l'écran de mot de passe et la page déchiffrée (D038). */
export async function embeddedFontFaces(): Promise<EmbeddedFontFaces> {
  const fonts = Object.values(FONTS);
  const data = await Promise.all(fonts.map(fontData));
  return { css: fonts.map((font, i) => fontFace(font, data[i]!)).join("\n"), data };
}
