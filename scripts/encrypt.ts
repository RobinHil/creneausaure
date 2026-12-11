// Chiffre la page compilée avec StaticCrypt (D004): bun run encrypt [fichier].
// Le mot de passe vient de STATICRYPT_PASSWORD et passe au CLI par son
// environnement, jamais en argument; le sel fixe vient de STATICRYPT_SALT. En
// cas d'échec, la page en clair est supprimée pour qu'elle ne parte jamais.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { embeddedFontFaces } from "./fonts.ts";
import { insertPrerendered } from "./prerender.ts";

export const PAGE_FILE = "dist/index.html";

/** Présent dans toute page produite par StaticCrypt, absent de la page en clair. */
export const ENCRYPTED_MARKER = "staticryptEncryptedMsgUniqueVariableName";

const STATICRYPT_CLI = createRequire(import.meta.url).resolve("staticrypt/cli/index.js");

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Gabarit de l'écran de mot de passe, à la charte (#22). */
export const PASSWORD_TEMPLATE = join(ROOT, "scripts/password-template.html");

/** Emplacement des dinos du gardien dans le gabarit. */
const GUARDS_MARKER = "<!-- gardiens -->";

/** Emplacement des polices embarquées dans le gabarit (D036). */
const FONTS_MARKER = "<!-- polices -->";

/**
 * Feuille vide laissée dans la page à la place des polices que porte le gabarit; celui-ci
 * la remplit avec sa propre feuille avant document.write (D038).
 */
export const SHARED_FONTS = "<style data-polices></style>";

/** Règle @font-face en data: de la feuille minifiée par Vite, son woff2 en base64 capturé. */
const PAGE_FONT_FACE =
  /@font-face\{[^{}]*url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)[^{}]*\}/g;

/**
 * Retire de la page les polices que le gabarit porte déjà (D038): chiffrées, elles
 * pèseraient une seconde fois, sans compression possible.
 */
export function shareFonts(html: string, embedded: readonly string[]): string {
  let shared = 0;
  const page = html.replace(PAGE_FONT_FACE, (rule, data: string) => {
    if (!embedded.includes(data)) return rule;
    shared++;
    return "";
  });
  // Une police du gabarit restée dans la page (règle d'une autre forme) pèserait deux fois
  if (embedded.some((data) => page.includes(data))) {
    throw new Error("police du gabarit restée dans la page: polices non partagées");
  }
  if (shared === 0) return html;
  if (page.includes(SHARED_FONTS) || !page.includes("</head>")) {
    throw new Error("page sans </head> ou déjà marquée: polices non partagées");
  }
  return page.replace("</head>", () => `${SHARED_FONTS}\n</head>`);
}

/**
 * Page compressée en gzip puis encodée en base64, que le gabarit décompresse après
 * déchiffrement (D020): un chiffré ne se compresse plus, la compression vient avant.
 */
export function packPage(html: string): string {
  return gzipSync(html, { level: 9 }).toString("base64");
}

export interface Secrets {
  password: string;
  salt: string;
}

/** Toute la protection de la page repose sur la longueur du mot de passe (docs/ZEUS-ICS.md). */
export const MIN_PASSWORD_LENGTH = 16;

/** Secrets de chiffrement validés; les messages ne citent jamais leur valeur. */
export function readSecrets(env: Record<string, string | undefined>): Secrets {
  const password = env.STATICRYPT_PASSWORD ?? "";
  if (password === "") throw new Error("STATICRYPT_PASSWORD manquant");
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    throw new Error(`STATICRYPT_PASSWORD doit compter au moins ${MIN_PASSWORD_LENGTH} caractères`);
  }
  const salt = env.STATICRYPT_SALT ?? "";
  if (salt === "") throw new Error("STATICRYPT_SALT manquant");
  if (!/^[0-9a-f]{32}$/i.test(salt)) {
    throw new Error(
      "STATICRYPT_SALT doit compter 32 caractères hexadécimaux (openssl rand -hex 16)",
    );
  }
  return { password, salt: salt.toLowerCase() };
}

/**
 * Gabarit prêt pour StaticCrypt: les sept gardiens viennent des dinos de l'application,
 * rendus en HTML statique comme l'attente de D011, et les polices y sont intégrées (D036).
 */
export async function passwordTemplate(fontCss?: string): Promise<string> {
  const template = await readFile(PASSWORD_TEMPLATE, "utf8");
  if (!template.includes(FONTS_MARKER)) {
    throw new Error(`${PASSWORD_TEMPLATE}: ${FONTS_MARKER} introuvable`);
  }
  const css = fontCss ?? (await embeddedFontFaces()).css;
  return insertPrerendered(
    template.replace(FONTS_MARKER, () => `<style id="polices">\n${css}\n</style>`),
    GUARDS_MARKER,
    (prerender) => prerender.guardDinosHtml(),
    { root: ROOT, source: PASSWORD_TEMPLATE },
  );
}

function runStatiCrypt(
  page: string,
  template: string,
  outDir: string,
  { password, salt }: Secrets,
): Promise<void> {
  const args = [
    STATICRYPT_CLI,
    page,
    "--directory",
    outDir,
    "--salt",
    salt,
    "--remember",
    "0",
    "--short",
    "--config",
    "false",
    "--template",
    template,
  ];
  return new Promise((done, fail) => {
    // Environnement minimal et dossier vide: le dotenv du CLI ne lit aucun .env
    const child = spawn(process.execPath, args, {
      cwd: outDir,
      env: { PATH: process.env.PATH, STATICRYPT_PASSWORD: password },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", fail);
    child.on("close", (code) => {
      if (code === 0) return done();
      const detail = output.replaceAll(password, "***").replaceAll(salt, "***").trim();
      fail(new Error(`StaticCrypt a échoué (code ${code})${detail ? `: ${detail}` : ""}`));
    });
  });
}

/** Remplace la page par sa version chiffrée; en cas d'échec, la supprime. */
export async function encryptPage(
  file: string,
  env: Record<string, string | undefined>,
): Promise<void> {
  const page = resolve(file);
  const plain = await readFile(page, "utf8").catch(() => {
    throw new Error(`${file} introuvable: lancer bun run build`);
  });
  if (plain.includes(ENCRYPTED_MARKER)) {
    throw new Error(`${file} est déjà chiffrée: relancer bun run build`);
  }
  let outDir: string | undefined;
  try {
    const secrets = readSecrets(env);
    outDir = await mkdtemp(join(tmpdir(), "creneausaure-encrypt-"));
    // Hors du dossier de sortie, où StaticCrypt écrit la page chiffrée sous son nom
    const template = join(outDir, "gabarit", "password-template.html");
    await mkdir(dirname(template));
    const fonts = await embeddedFontFaces();
    await writeFile(template, await passwordTemplate(fonts.css));
    const packed = join(outDir, "page", basename(page));
    await mkdir(dirname(packed));
    await writeFile(packed, packPage(shareFonts(plain, fonts.data)));
    await runStatiCrypt(packed, template, outDir, secrets);
    const encrypted = await readFile(join(outDir, basename(page)), "utf8").catch(() => "");
    if (!encrypted.includes(ENCRYPTED_MARKER)) {
      throw new Error("StaticCrypt n'a produit aucune page chiffrée");
    }
    await writeFile(page, encrypted);
  } catch (error) {
    await rm(page, { force: true });
    throw error;
  } finally {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const file = process.argv[2] ?? PAGE_FILE;
  try {
    await encryptPage(file, process.env);
    console.log(`${file}: page chiffrée`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Échec du chiffrement");
    process.exitCode = 1;
  }
}
