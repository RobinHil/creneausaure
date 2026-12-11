// Polices embarquées (D036): sous-ensembles latins de @fontsource (latin de base, lettres
// accentuées, ponctuation), sous licence OFL. src/index.css les déclare pour la page,
// passwordFontFaces pour l'écran de mot de passe; aucune requête hors de l'origine.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

export interface EmbeddedFont {
  family: string;
  /** Graisse ou plage de graisses (police variable). */
  weight: string;
  /** Fichier woff2 du paquet, tel que src/index.css le cite. */
  file: string;
}

export const FONTS = {
  titre: {
    family: "Bagel Fat One",
    weight: "400",
    file: "@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2",
  },
  sans: {
    family: "Space Grotesk",
    weight: "300 700",
    file: "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  },
  mono: {
    family: "Space Mono",
    weight: "400",
    file: "@fontsource/space-mono/files/space-mono-latin-400-normal.woff2",
  },
} satisfies Record<string, EmbeddedFont>;

const require = createRequire(import.meta.url);

/** Règle @font-face de la police, son woff2 intégré en data:. */
export async function fontFace({ family, weight, file }: EmbeddedFont): Promise<string> {
  const data = (await readFile(require.resolve(file))).toString("base64");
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

/** Polices de l'écran de mot de passe: titre et texte, le champ reste en ui-monospace. */
export async function passwordFontFaces(): Promise<string> {
  const faces = await Promise.all([FONTS.titre, FONTS.sans].map(fontFace));
  return `<style>\n${faces.join("\n")}\n</style>`;
}
