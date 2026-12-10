// Budget de poids de la page publiée (D020): bun run size [fichier] mesure
// dist/index.html chiffrée telle que le navigateur la télécharge, compressée en
// gzip, et échoue au-delà du seuil de docs/SPEC.md.
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { ENCRYPTED_MARKER, PAGE_FILE } from "./encrypt.ts";

/** Seuil de docs/SPEC.md, en octets transférés (1 Ko = 1000 octets). */
export const SIZE_LIMIT = 400_000;

export interface PageSize {
  raw: number;
  gzip: number;
}

/** Taille brute et taille gzip au niveau par défaut, celui d'un serveur web. */
export function pageSize(html: string): PageSize {
  const bytes = Buffer.from(html, "utf8");
  return { raw: bytes.length, gzip: gzipSync(bytes).length };
}

const ko = (bytes: number) => `${(bytes / 1000).toFixed(1)} Ko`;

/** Message de la mesure; lève une erreur si la page est en clair ou dépasse le seuil. */
export function checkSize(html: string, limit = SIZE_LIMIT): string {
  if (!html.includes(ENCRYPTED_MARKER)) {
    throw new Error("page en clair: mesurer la page chiffrée (bun run encrypt ou just e2e)");
  }
  const { raw, gzip } = pageSize(html);
  const report = `${ko(gzip)} gzip (${ko(raw)} brut), seuil ${ko(limit)} gzip`;
  if (gzip > limit) throw new Error(`page chiffrée trop lourde: ${report}`);
  return `page chiffrée: ${report}`;
}

if (import.meta.main) {
  const file = process.argv[2] ?? PAGE_FILE;
  try {
    const html = await readFile(file, "utf8").catch(() => {
      throw new Error(`${file} introuvable: lancer bun run build puis bun run encrypt`);
    });
    console.log(`${file}: ${checkSize(html)}`);
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : "mesure impossible"}`);
    process.exitCode = 1;
  }
}
