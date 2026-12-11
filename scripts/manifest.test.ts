import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { designTokens } from "./design-tokens.ts";
import { PASSWORD_TEMPLATE } from "./encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "./snapshot-source.ts";

interface Manifest {
  id: string;
  name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
  screenshots: { src: string; sizes: string; type: string; form_factor: string; label: string }[];
}

const manifest = async () =>
  JSON.parse(await readFile("public/manifest.webmanifest", "utf8")) as Manifest;

/** Largeur et hauteur lues dans l'en-tête IHDR d'un PNG. */
const pngSize = (png: Buffer) => `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;

/**
 * Opacité d'un pixel d'un PNG 8 bits RGB ou RGBA non entrelacé (types 2 et 6, ceux de
 * just brand): 255 sans canal alpha. Défiltre les lignes jusqu'à celle du pixel.
 */
function pngAlpha(png: Buffer, x: number, y: number): number {
  const width = png.readUInt32BE(16);
  const [depth, type, , , interlace] = png.subarray(24, 29);
  expect([depth, interlace]).toEqual([8, 0]);
  expect([2, 6]).toContain(type);
  if (type === 2) return 255;
  const chunks: Buffer[] = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") {
      chunks.push(png.subarray(at + 8, at + 8 + length));
    }
    at += length + 12;
  }
  const data = inflateSync(Buffer.concat(chunks));
  const stride = width * 4;
  let previous = Buffer.alloc(stride);
  for (let row = 0; row <= y; row++) {
    const filter = data[row * (stride + 1)]!;
    const line = Buffer.from(data.subarray(row * (stride + 1) + 1, (row + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? line[i - 4]! : 0;
      const up = previous[i]!;
      const upLeft = i >= 4 ? previous[i - 4]! : 0;
      const paeth = () => {
        const p = left + up - upLeft;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
        return a <= b && a <= c ? left : b <= c ? up : upLeft;
      };
      const predictor = [0, left, up, (left + up) >> 1, filter === 4 ? paeth() : 0][filter]!;
      line[i] = (line[i]! + predictor) & 0xff;
    }
    previous = line;
  }
  return previous[x * 4 + 3]!;
}

describe("public/manifest.webmanifest", () => {
  it("déclare Créneausaure en standalone, relatif au dossier publié, aux couleurs de fond", async () => {
    const { fond } = Object.fromEntries(await designTokens());
    expect(await manifest()).toMatchObject({
      name: "Créneausaure",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: fond!.light,
      theme_color: fond!.light,
    });
  });

  it("a pour id le dossier publié sur GitHub Pages, identité qu'il avait déjà sans id", async () => {
    // Un id relatif se résout à la racine de l'origine, partagée par les dépôts de
    // robinhil.github.io: sans le nom du dépôt, l'application changerait d'identité.
    const { id, start_url } = await manifest();
    const published = "https://robinhil.github.io/creneausaure/";
    expect(new URL(id, published).href).toBe(new URL(start_url, published).href);
  });

  it("déclare les icônes 192, 512 et maskable 512 de public/, à leur taille", async () => {
    const { icons } = await manifest();
    expect(icons.map(({ src, sizes, purpose }) => [src, sizes, purpose])).toEqual([
      ["icon-192.png", "192x192", "any"],
      ["icon-512.png", "512x512", "any"],
      ["icon-maskable-512.png", "512x512", "maskable"],
    ]);
    for (const { src, sizes, type } of icons) {
      expect(type).toBe("image/png");
      expect(pngSize(await readFile(join("public", src))), src).toBe(sizes);
    }
  });
});

describe("forme des icônes", () => {
  it("les icônes any sont arrondies sur fond transparent, pour GNOME et Windows qui les montrent telles quelles", async () => {
    const { icons } = await manifest();
    for (const { src, sizes } of icons.filter(({ purpose }) => purpose === "any")) {
      const png = await readFile(join("public", src));
      const size = Number(sizes.split("x")[0]);
      const last = size - 1;
      for (const [x, y] of [
        [0, 0],
        [last, 0],
        [0, last],
        [last, last],
      ] as const) {
        expect(pngAlpha(png, x, y), `${src} ${x},${y}`).toBe(0);
      }
      // Coin du carré arrondi, à 6 % du bord sur la diagonale: encore transparent.
      const corner = Math.round(size * 0.12);
      expect(pngAlpha(png, corner, corner), src).toBe(0);
      expect(pngAlpha(png, size >> 1, size >> 1), src).toBe(255);
      expect(pngAlpha(png, size >> 1, Math.round(size * 0.12)), src).toBe(255);
    }
  });

  it("l'icône maskable et l'icône Apple restent pleines: Android, ChromeOS, macOS et iOS les masquent", async () => {
    for (const file of ["icon-maskable-512.png", "apple-touch-icon.png"]) {
      const png = await readFile(join("public", file));
      const last = png.readUInt32BE(16) - 1;
      for (const [x, y] of [
        [0, 0],
        [last, 0],
        [0, last],
        [last, last],
      ] as const) {
        expect(pngAlpha(png, x, y), `${file} ${x},${y}`).toBe(255);
      }
    }
  });
});

describe("captures de la boîte d'installation enrichie", () => {
  it("une large et une étroite, à leur taille, dans les limites de Chrome", async () => {
    const { screenshots } = await manifest();
    expect(screenshots.map(({ form_factor }) => form_factor)).toEqual(["wide", "narrow"]);
    for (const { src, sizes, type, label } of screenshots) {
      expect(type).toBe("image/png");
      expect(label).not.toBe("");
      expect(pngSize(await readFile(join("public", src))), src).toBe(sizes);
      // Chaque côté entre 320 et 3840 px, le plus grand au plus 2,3 fois le plus petit.
      const [width, height] = sizes.split("x").map(Number) as [number, number];
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(320);
      expect(Math.max(width, height)).toBeLessThanOrEqual(3840);
      expect(Math.max(width, height) / Math.min(width, height)).toBeLessThanOrEqual(2.3);
    }
    const [wide, narrow] = screenshots.map(({ sizes }) => sizes.split("x").map(Number)) as [
      number[],
      number[],
    ];
    expect(wide[0]!).toBeGreaterThan(wide[1]!);
    expect(narrow[0]!).toBeLessThan(narrow[1]!);
  });
});

describe("head des pages", () => {
  it.each(["index.html", PASSWORD_TEMPLATE])(
    "lie le manifeste, l'icône Apple et le titre d'application dans %s",
    async (file) => {
      const html = await readFile(file, "utf8");
      const head = html.slice(0, html.indexOf("</head>"));
      expect(head).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
      expect(head).toContain('<link rel="apple-touch-icon" href="./apple-touch-icon.png" />');
      expect(head).toContain('<meta name="application-name" content="Créneausaure" />');
      expect(head).toContain('<meta name="apple-mobile-web-app-title" content="Créneausaure" />');
    },
  );

  it.each(["index.html", PASSWORD_TEMPLATE])(
    "étend %s sous l'encoche (viewport-fit=cover), la zone sûre prise en CSS",
    async (file) => {
      const html = await readFile(file, "utf8");
      expect(html).toMatch(/<meta name="viewport" content="[^"]*viewport-fit=cover" \/>/);
      const css = file === "index.html" ? await readFile("src/index.css", "utf8") : html;
      for (const side of ["top", "right", "bottom", "left"]) {
        expect(css).toContain(`env(safe-area-inset-${side})`);
      }
    },
  );
});

describe("fichiers publics et hors-ligne", () => {
  it("public/ ne contient ni service worker ni donnée d'EDT", async () => {
    const files = await readdir("public", { recursive: true, withFileTypes: true });
    const demo = JSON.parse(await readFile(DEMO_SNAPSHOT_FILE, "utf8")) as Snapshot;
    const titles = [...new Set(demo.courses.map(({ title }) => title))];
    for (const file of files.filter((entry) => entry.isFile())) {
      const content = await readFile(join(file.parentPath, file.name), "utf8");
      expect(file.name).not.toMatch(/\.(js|mjs|ics|json)$/);
      expect(content, file.name).not.toContain("serviceWorker");
      for (const title of titles) expect(content, file.name).not.toContain(title);
    }
  });

  it("ni la page ni le gabarit n'enregistrent de service worker (pas de mode hors-ligne)", async () => {
    const sources = (await readdir("src", { recursive: true }))
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => join("src", file));
    for (const file of [...sources, "index.html", PASSWORD_TEMPLATE]) {
      expect(await readFile(file, "utf8"), file).not.toContain("serviceWorker");
    }
  });
});
