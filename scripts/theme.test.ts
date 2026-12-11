import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { colors, designTokens } from "./design-tokens.ts";
import { PASSWORD_TEMPLATE } from "./encrypt.ts";

// Bloc des tokens sombres, posé par data-theme sur <html> (D030).
const DARK = ':root[data-theme="dark"] {';
const compact = (value: string) => value.replaceAll(" ", "");

describe("thème de src/index.css", () => {
  it("donne à chaque token de docs/DESIGN.md sa valeur claire et sa valeur sombre", async () => {
    const tokens = await designTokens();
    const css = await readFile("src/index.css", "utf8");
    const light = colors(css.slice(css.indexOf("@theme"), css.indexOf(DARK)));
    const darkBlock = css.slice(css.indexOf(DARK));
    const darkOnly = colors(darkBlock.slice(0, darkBlock.indexOf("}")));
    const dark = new Map([...light, ...darkOnly]);

    for (const name of darkOnly.keys()) expect(light.has(name), name).toBe(true);

    expect([...light.keys()].sort()).toEqual([...tokens.keys()].sort());
    for (const [name, { light: clair, dark: sombre }] of tokens) {
      expect(compact(light.get(name)!), `${name} clair`).toBe(compact(clair));
      expect(compact(dark.get(name)!), `${name} sombre`).toBe(compact(sombre));
    }
  });
});

describe("theme-color", () => {
  it.each(["index.html", PASSWORD_TEMPLATE])(
    "donne dans %s une couleur par thème, retrouvée par le script de thème",
    async (file) => {
      const tokens = await designTokens();
      const html = await readFile(file, "utf8");
      const metas = [...html.matchAll(/<meta\s+name="theme-color"\s+([^>]*?)\s*\/>/g)].map(
        ([, a]) => a!.replaceAll(/\s+/g, " "),
      );
      expect(metas).toEqual([
        `content="${tokens.get("fond")!.light}" media="(prefers-color-scheme: light)" data-theme-color="light"`,
        `content="${tokens.get("fond")!.dark}" media="(prefers-color-scheme: dark)" data-theme-color="dark"`,
      ]);
    },
  );
});
