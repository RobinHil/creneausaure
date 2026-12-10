import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SPECIES } from "../src/lib/drawDinos.ts";
import { encryptPage, PASSWORD_TEMPLATE, passwordTemplate, readSecrets } from "./encrypt.ts";

const PASSWORD = "mot de passe factice des tests";
const SALT = "0123456789abcdef0123456789abcdef";
const PLAIN = `<!doctype html><html lang="fr"><body><p>Réseaux avancés KB-604</p></body></html>`;

describe("readSecrets", () => {
  it("accepte un sel de 32 caractères hexadécimaux", () => {
    expect(readSecrets({ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: SALT })).toEqual({
      password: PASSWORD,
      salt: SALT,
    });
  });

  it("met le sel en minuscules comme StaticCrypt", () => {
    const { salt } = readSecrets({
      STATICRYPT_PASSWORD: PASSWORD,
      STATICRYPT_SALT: SALT.toUpperCase(),
    });
    expect(salt).toBe(SALT);
  });

  it.each([
    [{ STATICRYPT_SALT: SALT }, "STATICRYPT_PASSWORD manquant"],
    [{ STATICRYPT_PASSWORD: "", STATICRYPT_SALT: SALT }, "STATICRYPT_PASSWORD manquant"],
    [{ STATICRYPT_PASSWORD: PASSWORD }, "STATICRYPT_SALT manquant"],
    [{ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: "abc" }, "32 caractères hexadécimaux"],
    [{ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: `${SALT}0` }, "32 caractères hexadécimaux"],
    [
      { STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: "g".repeat(32) },
      "32 caractères hexadécimaux",
    ],
  ])("refuse %j", (env, message) => {
    expect(() => readSecrets(env)).toThrow(message);
  });

  it("ne cite jamais le sel refusé", () => {
    const salt = "z".repeat(32);
    expect(() => readSecrets({ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: salt })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(salt) }),
    );
  });
});

/** Tokens de docs/DESIGN.md: nom, valeur claire et valeur sombre. */
async function designTokens(): Promise<Map<string, { light: string; dark: string }>> {
  const design = await readFile("docs/DESIGN.md", "utf8");
  const tokens = new Map<string, { light: string; dark: string }>();
  for (const [, name, light, dark] of design.matchAll(
    /^\| `([\w-]+)` \| ([^|]+?) \| ([^|]+?) \|/gm,
  )) {
    tokens.set(name!, { light: light!, dark: dark === "identique" ? light! : dark! });
  }
  return tokens;
}

/** Couleurs déclarées dans un bloc CSS: --color-nom: valeur. */
function colors(css: string): Map<string, string> {
  return new Map([...css.matchAll(/--color-([\w-]+): ([^;]+);/g)].map(([, n, v]) => [n!, v!]));
}

describe("passwordTemplate", () => {
  let html: string;

  beforeEach(async () => {
    html ??= await passwordTemplate();
  });

  it("place les sept gardiens, chacun content et inquiet, cachés jusqu'au tirage", () => {
    for (const species of SPECIES) {
      const guard = html.match(
        new RegExp(`<span data-guard-dino="${species}" hidden="">(.*?)</span>`, "s"),
      );
      expect(guard, species).not.toBeNull();
      expect(guard![1]!.match(/<svg[^>]*class="(content|inquiet)"/g)).toHaveLength(2);
    }
    expect(html).not.toContain("<!-- gardiens -->");
  });

  it("garde des identifiants uniques pour les clipPath des dinos", () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("annonce la page en français avec favicon et aperçu de lien", () => {
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain("<title>Créneausaure</title>");
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./favicon.svg" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="./apple-touch-icon.png" />');
    expect(html).toContain('<meta property="og:title" content="Créneausaure" />');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/[^"]+\/og-image\.png" \/>/);
  });

  it("charge les polices sans retenir l'écran (D012)", () => {
    expect(html).toMatch(/href="https:\/\/fonts\.googleapis\.com\/[^"]+"\s+media="print"/);
    expect(html).toContain(`onload="this.media = 'all'"`);
    expect(html).not.toContain("window.onload");
  });

  it("coche se souvenir de moi par défaut (parcours 1)", () => {
    expect(html).toMatch(/<input id="remember" type="checkbox" name="remember" checked \/>/);
  });

  it("n'emploie que les tokens de docs/DESIGN.md, dans les deux thèmes", async () => {
    const tokens = await designTokens();
    const [light, dark] = html.split("@media (prefers-color-scheme: dark)");
    expect(colors(light!).size).toBeGreaterThan(0);
    for (const [name, value] of colors(light!)) {
      expect(value, name).toBe(tokens.get(name)?.light);
    }
    const darkColors = colors(dark!.slice(0, dark!.indexOf("}")));
    expect(darkColors.size).toBeGreaterThan(0);
    for (const [name, value] of colors(light!)) {
      const expected = tokens.get(name)!.dark;
      if (expected !== value) expect(darkColors.get(name), name).toBe(expected);
    }
    for (const [name, value] of darkColors) {
      expect(value, name).toBe(tokens.get(name)?.dark);
    }
  });

  it("garde les clés de localStorage du gabarit par défaut: un mot de passe mémorisé reste valable", () => {
    expect(html).toContain('rememberPassphraseKey: "staticrypt_passphrase"');
    expect(html).toContain('rememberExpirationKey: "staticrypt_expiration"');
  });

  it("garde les marqueurs StaticCrypt du gabarit", async () => {
    const source = await readFile(PASSWORD_TEMPLATE, "utf8");
    expect(source).toMatch(/\/\*\[\|js_staticrypt\|]\*\/ ?0/);
    expect(source).toMatch(/\/\*\[\|staticrypt_config\|]\*\/ ?0/);
  });
});

describe("encryptPage", () => {
  let dir: string;
  let page: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "creneausaure-"));
    page = join(dir, "index.html");
    await writeFile(page, PLAIN);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const env = { STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: SALT };

  it("remplace la page par sa version chiffrée, sans texte en clair", async () => {
    await encryptPage(page, env);
    const html = await readFile(page, "utf8");
    expect(html).toContain("staticryptEncryptedMsgUniqueVariableName");
    expect(html).toContain(SALT);
    expect(html).not.toContain("Réseaux avancés");
    expect(html).not.toContain("KB-604");
    expect(html).not.toContain(PASSWORD);
  });

  it("habille la page chiffrée du gabarit à la charte, marqueurs remplis", async () => {
    await encryptPage(page, env);
    const html = await readFile(page, "utf8");
    expect(html).toContain("Le gardien du rempart demande le mot de passe.");
    expect(html).toContain("data-guard-dino");
    expect(html).not.toMatch(/\/\*\[\|/);
  });

  it("garde le mot de passe en mémoire sans expiration (--remember 0)", async () => {
    await encryptPage(page, env);
    const html = await readFile(page, "utf8");
    expect(html).toContain('"isRememberEnabled":true,"rememberDurationInDays":0');
  });

  it("n'écrit pas de .staticrypt.json dans le dossier courant", async () => {
    const before = process.cwd();
    process.chdir(dir);
    try {
      await encryptPage(page, env);
    } finally {
      process.chdir(before);
    }
    await expect(readFile(join(dir, ".staticrypt.json"), "utf8")).rejects.toThrow();
  });

  it.each([
    [{ STATICRYPT_SALT: SALT }],
    [{ STATICRYPT_PASSWORD: PASSWORD }],
    [{ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: "1234" }],
  ])("supprime la page en clair quand les secrets sont invalides: %j", async (bad) => {
    await expect(encryptPage(page, bad)).rejects.toThrow();
    await expect(readFile(page, "utf8")).rejects.toThrow();
  });

  it("supprime la page en clair quand le dossier temporaire ne peut être créé", async () => {
    const before = process.env.TMPDIR;
    process.env.TMPDIR = join(dir, "absent");
    try {
      await expect(encryptPage(page, env)).rejects.toThrow();
    } finally {
      if (before === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = before;
    }
    await expect(readFile(page, "utf8")).rejects.toThrow();
  });

  it("refuse une page déjà chiffrée et la laisse en place", async () => {
    await encryptPage(page, env);
    const encrypted = await readFile(page, "utf8");
    await expect(encryptPage(page, env)).rejects.toThrow("déjà chiffrée");
    expect(await readFile(page, "utf8")).toBe(encrypted);
  });

  it("échoue clairement sans page à chiffrer", async () => {
    await expect(encryptPage(join(dir, "absente.html"), env)).rejects.toThrow("introuvable");
  });
});
