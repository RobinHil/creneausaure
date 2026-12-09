// Chiffre la page compilée avec StaticCrypt (D004): bun run encrypt [fichier].
// Le mot de passe vient de STATICRYPT_PASSWORD et passe au CLI par son
// environnement, jamais en argument; le sel fixe vient de STATICRYPT_SALT. En
// cas d'échec, la page en clair est supprimée pour qu'elle ne parte jamais.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

export const PAGE_FILE = "dist/index.html";

/** Présent dans toute page produite par StaticCrypt, absent de la page en clair. */
const ENCRYPTED_MARKER = "staticryptEncryptedMsgUniqueVariableName";

const STATICRYPT_CLI = createRequire(import.meta.url).resolve("staticrypt/cli/index.js");

// Textes de l'écran de mot de passe par défaut, en attendant le gabarit à la charte (#22)
const TEMPLATE_OPTIONS = {
  "--template-title": "Créneausaure",
  "--template-instructions":
    "Le gardien du rempart demande le mot de passe. Une seule fois, promis.",
  "--template-placeholder": "Mot de passe",
  "--template-remember": "Se souvenir de moi",
  "--template-button": "Entrer",
  "--template-error": "Raté, ce n'est pas le bon mot de passe.",
  "--template-toggle-show": "Afficher le mot de passe",
  "--template-toggle-hide": "Masquer le mot de passe",
  // rose-texte et fond de docs/DESIGN.md: texte blanc du bouton à 5.2:1
  "--template-color-primary": "#c9156a",
  "--template-color-secondary": "#fff6e5",
};

export interface Secrets {
  password: string;
  salt: string;
}

/** Secrets de chiffrement validés; les messages ne citent jamais leur valeur. */
export function readSecrets(env: Record<string, string | undefined>): Secrets {
  const password = env.STATICRYPT_PASSWORD ?? "";
  if (password === "") throw new Error("STATICRYPT_PASSWORD manquant");
  const salt = env.STATICRYPT_SALT ?? "";
  if (salt === "") throw new Error("STATICRYPT_SALT manquant");
  if (!/^[0-9a-f]{32}$/i.test(salt)) {
    throw new Error(
      "STATICRYPT_SALT doit compter 32 caractères hexadécimaux (openssl rand -hex 16)",
    );
  }
  return { password, salt: salt.toLowerCase() };
}

function runStatiCrypt(page: string, outDir: string, { password, salt }: Secrets): Promise<void> {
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
    ...Object.entries(TEMPLATE_OPTIONS).flat(),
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
    outDir = await mkdtemp(join(tmpdir(), "creneausaure-encrypt-"));
    await runStatiCrypt(page, outDir, readSecrets(env));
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
