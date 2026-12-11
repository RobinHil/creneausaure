import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { PASSWORD_TEMPLATE } from "./encrypt.ts";
import { FONTS, ROOT } from "./fonts.ts";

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

// Tables d'un woff2 (spécification W3C WOFF 2.0): répertoire puis flux brotli unique où
// les tables se suivent; cmap et GSUB n'y sont jamais transformées.
const KNOWN_TAGS = (
  "cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp " +
  "hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL " +
  "SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx " +
  "opbd prop trak Zapf Silf Glat Gloc Feat Sill"
)
  .match(/.{4} ?/g)!
  .map((tag) => tag.slice(0, 4));

function woff2Tables(woff2: Buffer): Map<string, Buffer> {
  let pos = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = woff2[pos++]!;
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
  };
  const entries: { tag: string; length: number }[] = [];
  for (let i = 0; i < woff2.readUInt16BE(12); i++) {
    const flags = woff2[pos++]!;
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 63) {
      tag = woff2.toString("latin1", pos, pos + 4);
      pos += 4;
    }
    let length = base128();
    const version = flags >> 6;
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    if (transformed) length = base128();
    entries.push({ tag: tag!, length });
  }
  const data = brotliDecompressSync(woff2.subarray(pos, pos + woff2.readUInt32BE(20)));
  const tables = new Map<string, Buffer>();
  let offset = 0;
  for (const { tag, length } of entries) {
    tables.set(tag, data.subarray(offset, offset + length));
    offset += length;
  }
  return tables;
}

/** Points de code de la sous-table Unicode de cmap (format 4 ou 12). */
function codePoints(cmap: Buffer): Set<number> {
  const points = new Set<number>();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const offset = cmap.readUInt32BE(4 + i * 8 + 4);
    const sub = cmap.subarray(offset);
    if (sub.readUInt16BE(0) === 12) {
      for (let g = 0; g < sub.readUInt32BE(12); g++) {
        const start = sub.readUInt32BE(16 + g * 12);
        for (let c = start; c <= sub.readUInt32BE(20 + g * 12); c++) points.add(c);
      }
      return points;
    }
    if (sub.readUInt16BE(0) === 4) {
      const segments = sub.readUInt16BE(6) / 2;
      for (let s = 0; s < segments; s++) {
        const end = sub.readUInt16BE(14 + s * 2);
        const start = sub.readUInt16BE(16 + segments * 2 + s * 2);
        const delta = sub.readInt16BE(16 + segments * 4 + s * 2);
        const rangeAt = 16 + segments * 6 + s * 2;
        const range = sub.readUInt16BE(rangeAt);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const glyph = range
            ? sub.readUInt16BE(rangeAt + range + (c - start) * 2)
            : (c + delta) & 0xffff;
          if (glyph !== 0) points.add(c);
        }
      }
      return points;
    }
  }
  return points;
}

/** Étiquettes des fonctions typographiques de GSUB. */
function gsubFeatures(gsub: Buffer): Set<string> {
  const list = gsub.subarray(gsub.readUInt16BE(6));
  return new Set(
    Array.from({ length: list.readUInt16BE(0) }, (_, i) =>
      list.toString("latin1", 2 + i * 6, 6 + i * 6),
    ),
  );
}

const tablesOf = async (path: string) => woff2Tables(await readFile(path));

/** Caractères que l'interface écrit en dehors des données Zeus. */
async function interfaceCharacters(): Promise<Set<string>> {
  const { globSync } = await import("node:fs");
  const files = globSync("src/**/*.{ts,tsx}", { cwd: ROOT }).filter((f) => !f.includes(".test."));
  const sources = await Promise.all(
    [...files.map((file) => join(ROOT, file)), PASSWORD_TEMPLATE].map((file) =>
      readFile(file, "utf8"),
    ),
  );
  return new Set([...sources.join("")].filter((char) => char >= " " && char !== "\u007f"));
}

/** Lettres et signes du français, dates et nombres d'Intl en fr-FR compris. */
const FRENCH =
  "àâäæçéèêëîïôöœùûüÿÀÂÄÆÇÉÈÊËÎÏÔÖŒÙÛÜ«»\u2019\u2018\u201c\u201d\u2026\u2013\u2014\u00a0€°" +
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

describe("polices embarquées (D036, D038)", () => {
  it("src/index.css déclare les trois polices de scripts/fonts.ts, sans repli visible", async () => {
    const css = await readFile("src/index.css", "utf8");
    expect(fontFaces(css)).toEqual(
      Object.values(FONTS).map(({ family, weight, file }) => ({
        family,
        weight,
        file: `../${file}`,
        display: "block",
      })),
    );
  });

  it.each(Object.values(FONTS))(
    "$family: woff2 sous licence OFL, mêmes glyphes que le sous-ensemble latin d'origine",
    async ({ file, source }) => {
      const woff2 = await readFile(join(ROOT, file));
      expect(woff2.subarray(0, 4).toString("latin1")).toBe("wOF2");
      const license = await readFile(join(ROOT, file.replace(/\.woff2$/, ".LICENSE")), "utf8");
      expect(license).toContain("SIL Open Font License");
      expect(source).toMatch(/-latin-[^/]*\.woff2$/);
      const subset = codePoints(woff2Tables(woff2).get("cmap")!);
      const original = codePoints((await tablesOf(require.resolve(source))).get("cmap")!);
      expect([...subset].sort()).toEqual([...original].sort());
      expect((await readFile(join(ROOT, file))).length).toBeLessThan(
        (await readFile(require.resolve(source))).length,
      );
    },
  );

  it.each(Object.values(FONTS))(
    "$family dessine chaque caractère de l'interface et du français",
    async ({ file }) => {
      const points = codePoints((await tablesOf(join(ROOT, file))).get("cmap")!);
      const chars = [...(await interfaceCharacters()), ...FRENCH];
      const missing = chars.filter((char) => !points.has(char.codePointAt(0)!));
      expect(missing.map((char) => `U+${char.codePointAt(0)!.toString(16)}`)).toEqual([]);
    },
  );

  it("Space Grotesk garde ses chiffres tabulaires et les fonctions appliquées par défaut", async () => {
    const features = gsubFeatures((await tablesOf(join(ROOT, FONTS.sans.file))).get("GSUB")!);
    for (const tag of ["tnum", "ccmp", "liga"]) expect(features, tag).toContain(tag);
    expect(features).not.toContain("frac");
  });

  it("chaque graisse employée par la page ou le gabarit est couverte par sa police", async () => {
    const files = (await import("node:fs")).globSync("src/**/*.tsx", { cwd: ROOT });
    const sources = await Promise.all(files.map((file) => readFile(join(ROOT, file), "utf8")));
    const tailwind: Record<string, number> = { normal: 400, medium: 500, semibold: 600, bold: 700 };
    const used = new Set([400]);
    for (const [, name] of sources
      .join("")
      .matchAll(/\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/g)) {
      used.add(tailwind[name!] ?? 0);
    }
    const template = await readFile(PASSWORD_TEMPLATE, "utf8");
    for (const [, weight] of template.matchAll(/font-weight:\s*(\d+)/g)) used.add(Number(weight));
    const [min, max = min] = FONTS.sans.weight.split(" ").map(Number);
    for (const weight of used) {
      expect(weight, `graisse ${weight}`).toBeGreaterThanOrEqual(min!);
      expect(weight, `graisse ${weight}`).toBeLessThanOrEqual(max!);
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
