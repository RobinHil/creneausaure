import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { designTokens } from "./design-tokens.ts";
import { PASSWORD_TEMPLATE } from "./encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "./snapshot-source.ts";

interface Manifest {
  name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
}

const manifest = async () =>
  JSON.parse(await readFile("public/manifest.webmanifest", "utf8")) as Manifest;

/** Largeur et hauteur lues dans l'en-tête IHDR d'un PNG. */
const pngSize = (png: Buffer) => `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;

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

  it("n'a pas d'id: celui-ci se résout à la racine de l'origine, partagée sur GitHub Pages", async () => {
    // Sans id, l'identité de l'application est start_url, donc le dossier publié.
    expect(await manifest()).not.toHaveProperty("id");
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
