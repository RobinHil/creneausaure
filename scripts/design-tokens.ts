import { readFile } from "node:fs/promises";

/** Tokens de docs/DESIGN.md: nom, valeur claire et valeur sombre. */
export async function designTokens(): Promise<Map<string, { light: string; dark: string }>> {
  const design = await readFile("docs/DESIGN.md", "utf8");
  const tokens = new Map<string, { light: string; dark: string }>();
  for (const [, name, light, dark] of design.matchAll(
    /^\| `([\w-]+)` \| ([^|]+?) \| ([^|]+?) \|/gm,
  )) {
    tokens.set(name!, { light: light!, dark: dark === "identique" ? light! : dark! });
  }
  return tokens;
}

/** Couleurs déclarées dans un bloc CSS: --color-nom: valeur. */
export function colors(css: string): Map<string, string> {
  return new Map([...css.matchAll(/--color-([\w-]+): ([^;]+);/g)].map(([, n, v]) => [n!, v!]));
}
