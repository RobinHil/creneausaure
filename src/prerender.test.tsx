import { describe, expect, it } from "vitest";
import { guardDinosHtml, loadingScreenHtml } from "./prerender.tsx";

const ids = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id!);

describe("HTML statique", () => {
  it("garde des identifiants de clipPath distincts d'une sortie à l'autre", () => {
    // Deux sorties de renderToStaticMarkup sur une même page ne doivent rien se prendre.
    const all = [...ids(loadingScreenHtml()), ...ids(guardDinosHtml())];
    expect(all.length).toBeGreaterThan(14);
    expect(new Set(all).size).toBe(all.length);
  });

  it("laisse les dinos à l'endroit: leur page les retourne au hasard par script", () => {
    for (const html of [loadingScreenHtml(), guardDinosHtml()]) {
      const svgs = html.match(/<svg[^>]*>/g)!;
      expect(svgs.length).toBeGreaterThan(0);
      expect(svgs.filter((svg) => svg.includes("scale-x"))).toEqual([]);
    }
    expect(loadingScreenHtml()).toContain('toggle("-scale-x-100",Math.random()<.5)');
  });

  it("référence chaque clipPath par un identifiant de sa propre sortie", () => {
    for (const html of [loadingScreenHtml(), guardDinosHtml()]) {
      const own = new Set(ids(html));
      for (const [, id] of html.matchAll(/clip-path="url\(#([^)]+)\)"/g)) {
        expect(own.has(id!), id).toBe(true);
      }
    }
  });
});
