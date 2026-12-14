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

// Contraste WCAG entre deux couleurs #rrggbb (ou triplets sRGB).
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const luminance = (color: Rgb) => {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (one: Rgb, other: Rgb) => {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high! + 0.05) / (low! + 0.05);
};
const over = (top: Rgb, under: Rgb, alpha: number) =>
  top.map((v, i) => alpha * v + (1 - alpha) * under[i]!) as Rgb;
// Saturation HSL, de 0 à 1.
const saturation = (color: Rgb) => {
  const [max, min] = [Math.max(...color) / 255, Math.min(...color) / 255];
  return max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1));
};

describe("thème sombre vif (#74, D035)", () => {
  it("garde 4.5:1 au texte des cartes, horaires en encre douce et cours passé estompé à 0.72 sur la trame compris", async () => {
    const tokens = await designTokens();
    const dark = (name: string) => rgb(tokens.get(name)!.dark);
    const ink = dark("encre");
    for (const card of ["cyber-pale", "dev-pale"]) {
      expect(contrast(ink, dark(card)), card).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark("encre-douce"), dark(card)), `horaires ${card}`).toBeGreaterThanOrEqual(
        4.5,
      );
      for (const under of ["fond", "fond-points"]) {
        const past = over(dark(card), dark(under), 0.72);
        expect(
          contrast(over(ink, past, 0.72), past),
          `${card} passé sur ${under}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const [text, under] of [
      ["encre-douce", "surface"],
      ["encre-douce", "fond"],
      ["rose-texte", "surface"],
      ["erreur", "surface"],
    ] as const) {
      expect(contrast(dark(text), dark(under)), `${text} sur ${under}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(ink, dark("libre-pale"))).toBeGreaterThanOrEqual(4.5);
    // Anneau de focus rose sur la page et sur les panneaux
    for (const under of ["fond", "surface"]) {
      expect(contrast(dark("rose"), dark(under)), under).toBeGreaterThanOrEqual(3);
    }
  });

  it("donne aux cartes, aux hachures et à la trame des couleurs franches, pas des gris teintés", async () => {
    const tokens = await designTokens();
    for (const name of ["cyber-pale", "dev-pale", "libre-pale", "fond-points"]) {
      expect(saturation(rgb(tokens.get(name)!.dark)), name).toBeGreaterThanOrEqual(0.45);
    }
    // La trame se voit sur le fond.
    const { fond, "fond-points": points } = Object.fromEntries(
      ["fond", "fond-points"].map((name) => [name, rgb(tokens.get(name)!.dark)]),
    );
    expect(contrast(points!, fond!)).toBeGreaterThanOrEqual(1.8);
  });
});

// Teinte HSL, en degrés.
const hue = ([r, g, b]: Rgb) => {
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe("nuit profonde et dev en mandarine (#117, D035)", () => {
  it("assombrit le fond en gardant sa teinte bleue, sans toucher aux cartes cyber", async () => {
    const tokens = await designTokens();
    const fond = rgb(tokens.get("fond")!.dark);
    // Moitié de la luminance de l'ancien fond #121538 au plus
    expect(luminance(fond)).toBeLessThanOrEqual(luminance(rgb("#121538")) / 2);
    expect(hue(fond)).toBeGreaterThanOrEqual(220);
    expect(hue(fond)).toBeLessThanOrEqual(250);
    expect(tokens.get("cyber-pale")!.dark).toBe("#5326d9");
  });

  it("donne aux cartes dev un orange franc, loin du violet cyber et du rose des examens", async () => {
    const tokens = await designTokens();
    const dev = rgb(tokens.get("dev-pale")!.dark);
    expect(saturation(dev)).toBeGreaterThanOrEqual(0.85);
    expect(hue(dev)).toBeGreaterThanOrEqual(18);
    expect(hue(dev)).toBeLessThanOrEqual(35);
    // Plus claire que l'ancien ambre #834a00, donc plus vive à saturation égale
    expect(luminance(dev)).toBeGreaterThan(luminance(rgb("#834a00")));
  });
});

describe("ligne de l'heure (issue #111)", () => {
  it.each(["light", "dark"] as const)(
    "détache son liseré encre à 3:1 de tout ce qu'elle traverse (thème %s)",
    async (theme) => {
      const tokens = await designTokens();
      const color = (name: string) => rgb(tokens.get(name)![theme]);
      const ink = color("encre");
      const grounds = ["fond", "fond-points"];
      const crossed: [string, Rgb][] = grounds.map((name) => [name, color(name)]);
      for (const band of ["cyber-pale", "dev-pale", "libre-pale"]) {
        crossed.push([band, color(band)]);
      }
      // Carte passée estompée à 0.72, sur le fond ou sur un point de la trame
      for (const card of ["cyber-pale", "dev-pale"]) {
        for (const under of grounds) {
          crossed.push([`${card} passé sur ${under}`, over(color(card), color(under), 0.72)]);
        }
      }
      for (const [name, under] of crossed) {
        expect(contrast(ink, under), name).toBeGreaterThanOrEqual(3);
      }
    },
  );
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

describe("color-scheme (D051)", () => {
  it.each(["index.html", PASSWORD_TEMPLATE])(
    "déclare dans %s que la page gère les deux thèmes, dans le head et avant tout style",
    async (file) => {
      const html = await readFile(file, "utf8");
      const meta = html.indexOf('<meta name="color-scheme" content="light dark" />');
      expect(meta).toBeGreaterThan(-1);
      expect(meta).toBeLessThan(html.search(/<style|<script/));
    },
  );

  it.each(["src/index.css", PASSWORD_TEMPLATE])(
    "pose dans %s only light sur :root et dark sur le thème sombre",
    async (file) => {
      const css = (await readFile(file, "utf8")).replaceAll(/\/\*.*?\*\//gs, "");
      expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*only light;/);
      expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark;/);
    },
  );
});
