import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { PASSWORD_TEMPLATE } from "./encrypt.ts";
import { FONTS } from "./fonts.ts";

const require = createRequire(import.meta.url);

/** Règles @font-face d'une feuille: famille, graisse, fichier cité et affichage. */
function fontFaces(css: string) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: body!.match(/font-family:\s*"([^"]+)"/)?.[1],
    weight: body!.match(/font-weight:\s*([^;]+);/)?.[1],
    file: body!.match(/url\("([^"]+)"\)/)?.[1],
    display: body!.match(/font-display:\s*([^;]+);/)?.[1],
  }));
}

describe("polices embarquées (D036)", () => {
  it("src/index.css déclare les trois polices de scripts/fonts.ts, sans repli visible", async () => {
    const css = await readFile("src/index.css", "utf8");
    expect(fontFaces(css)).toEqual(
      Object.values(FONTS).map((font) => ({ ...font, display: "block" })),
    );
  });

  it("chaque police est un sous-ensemble latin en woff2, sous licence OFL", async () => {
    for (const { file } of Object.values(FONTS)) {
      expect(file).toMatch(/-latin-[^/]*\.woff2$/);
      const woff2 = await readFile(require.resolve(file));
      expect(woff2.subarray(0, 4).toString("latin1"), file).toBe("wOF2");
      const pkg = file.slice(0, file.indexOf("/files/"));
      const license = await readFile(require.resolve(`${pkg}/LICENSE`), "utf8");
      expect(license, file).toContain("SIL Open Font License");
    }
  });

  it.each(["index.html", PASSWORD_TEMPLATE])(
    "%s n'appelle aucune origine externe et pose la CSP avant tout script",
    async (file) => {
      const html = await readFile(file, "utf8");
      expect(html).not.toMatch(/(href|src)="(https?:)?\/\//);
      const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1];
      expect(csp).toBe(
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; base-uri 'none'; form-action 'none'",
      );
      expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<script"));
    },
  );
});
