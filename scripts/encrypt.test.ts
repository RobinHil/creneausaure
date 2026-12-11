import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SPECIES } from "../src/lib/drawDinos.ts";
import { colors, designTokens } from "./design-tokens.ts";
import {
  encryptPage,
  packPage,
  PASSWORD_TEMPLATE,
  passwordTemplate,
  MIN_PASSWORD_LENGTH,
  readSecrets,
  SHARED_FONTS,
  shareFonts,
} from "./encrypt.ts";
import { embeddedFontFaces, FONTS } from "./fonts.ts";

interface Codec {
  decode(msg: string, hashedPassword: string, salt: string): Promise<{ decoded?: string }>;
}
const require = createRequire(import.meta.url);
const cryptoEngine = require("staticrypt/lib/cryptoEngine.js") as {
  hashPassword(password: string, salt: string): Promise<string>;
};
const codec = (require("staticrypt/lib/codec.js") as { init(engine: unknown): Codec }).init(
  cryptoEngine,
);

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

  it("accepte un mot de passe de 16 caractères, accents compris", () => {
    const password = "é".repeat(MIN_PASSWORD_LENGTH);
    expect(readSecrets({ STATICRYPT_PASSWORD: password, STATICRYPT_SALT: SALT }).password).toBe(
      password,
    );
  });

  it("refuse un mot de passe de moins de 16 caractères sans le citer", () => {
    const password = "court-de-15-car";
    expect(password).toHaveLength(MIN_PASSWORD_LENGTH - 1);
    expect(() => readSecrets({ STATICRYPT_PASSWORD: password, STATICRYPT_SALT: SALT })).toThrow(
      expect.objectContaining({
        message: expect.stringMatching(/^(?!.*court-de-15-car).*au moins 16 caractères/),
      }),
    );
  });

  it("ne cite jamais le sel refusé", () => {
    const salt = "z".repeat(32);
    expect(() => readSecrets({ STATICRYPT_PASSWORD: PASSWORD, STATICRYPT_SALT: salt })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(salt) }),
    );
  });
});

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

  it("dessine le rempart caché aux lecteurs d'écran, en aplats des seuls tokens (#75)", () => {
    const wall = html.slice(html.indexOf('<div class="mur">'), html.indexOf("<form"));
    expect(html).toMatch(/<div class="rempart" aria-hidden="true">/);
    // Merlons de 28 px tous les 42 px, le premier à un créneau de la tour de 56 px: sur une
    // largeur multiple de 42 px, la courtine (42n + 14) en tient n à intervalles égaux
    expect(wall).toContain('<pattern id="merlons" x="70" width="42"');
    expect(wall).toContain('d="M1 105V23H15V35H21V23H35V35H41V23H55V105Z"');
    expect(html).toContain("width: round(down, 100%, 42px);");
    expect(wall).toContain('fill="url(#appareil)"');
    // Couleurs par classe CSS, donc par var(--color-...): ni couleur en dur ni dégradé
    expect(wall).not.toMatch(/#[0-9a-f]{3,6}\b|rgb|Gradient|(fill|stroke)="(?!url)/i);
  });

  it("ajoute moins de 2 Ko gzip avec le dessin du rempart (#75)", async () => {
    const template = await readFile(PASSWORD_TEMPLATE, "utf8");
    const bare = template
      .replace(/<div class="mur">[\s\S]*?\n {8}<\/div>\n/, "")
      .replace(/\n {6}[^\n{}]*\.mur[^{]*\{[^}]*\}\n/g, "\n");
    expect(bare).not.toMatch(/\.mur|class="mur/);
    expect(gzipSync(template).length - gzipSync(bare).length).toBeLessThan(2000);
  });

  it("annonce la page en français avec favicon et aperçu de lien", () => {
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain("<title>Créneausaure</title>");
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./favicon.svg" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="./apple-touch-icon.png" />');
    expect(html).toContain('<meta property="og:title" content="Créneausaure" />');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/[^"]+\/og-image\.png" \/>/);
  });

  it("intègre une seule fois les trois polices en data:, sans feuille externe (D036, D038)", () => {
    const sheet = html.match(/<style id="polices">([^<]*)<\/style>/)?.[1] ?? "";
    for (const { family } of Object.values(FONTS)) {
      expect(sheet).toMatch(
        new RegExp(`font-family: "${family}";[^}]*src: url\\(data:font/woff2;base64,`),
      );
    }
    expect(html.match(/data:font\/woff2/g)).toHaveLength(Object.values(FONTS).length);
    expect(html).not.toContain("<!-- polices -->");
    expect(html).not.toMatch(/<link[^>]+rel="(stylesheet|preconnect)"/);
    expect(html).not.toContain("window.onload");
  });

  it("coche se souvenir de moi par défaut (parcours 1)", () => {
    expect(html).toMatch(/<input id="remember" type="checkbox" name="remember" checked \/>/);
  });

  it("n'emploie que les tokens de docs/DESIGN.md, dans les deux thèmes", async () => {
    const tokens = await designTokens();
    const [light, dark] = html.split(':root[data-theme="dark"] {');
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

describe("shareFonts", () => {
  const rule = (family: string, data: string) =>
    `@font-face{font-family:${family};font-display:block;src:url(data:font/woff2;base64,${data})format("woff2")}`;
  const page = (css: string) =>
    `<!doctype html><html><head><style>body{margin:0}${css}p{color:red}</style></head><body></body></html>`;

  it("retire les polices que porte le gabarit et laisse la feuille à remplir (D038)", () => {
    const html = page(rule("Bagel Fat One", "QUJD") + rule("Space Mono", "REVG"));
    expect(shareFonts(html, ["QUJD", "REVG"])).toBe(
      `<!doctype html><html><head><style>body{margin:0}p{color:red}</style>${SHARED_FONTS}\n</head><body></body></html>`,
    );
  });

  it("garde une police que le gabarit ne porte pas", () => {
    const other = rule("Autre", "WFla");
    const shared = shareFonts(page(rule("Space Mono", "REVG") + other), ["REVG"]);
    expect(shared).toContain(other);
    expect(shared).not.toContain("REVG");
  });

  it("refuse une page qui garderait une police du gabarit sous une autre forme", () => {
    const quoted = `@font-face{font-family:X;src:url("data:font/woff2;base64,REVG")}`;
    expect(() => shareFonts(page(quoted), ["REVG"])).toThrow("police du gabarit");
  });

  it("laisse intacte une page sans police partagée", () => {
    expect(shareFonts(PLAIN, ["REVG"])).toBe(PLAIN);
  });

  it("le gabarit remplit la feuille avec la sienne avant document.write", async () => {
    const template = await passwordTemplate("");
    expect(template).toContain(`html.replace("${SHARED_FONTS}", () => fonts)`);
    expect(template).toContain('document.getElementById("polices").outerHTML');
  });
});

describe("packPage", () => {
  it("compresse la page en gzip encodé en base64, sans perte", () => {
    const html = PLAIN.repeat(50);
    const packed = packPage(html);
    expect(packed).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(packed.length).toBeLessThan(html.length / 10);
    expect(gunzipSync(Buffer.from(packed, "base64")).toString("utf8")).toBe(html);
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

  it("chiffre la page compressée, que le gabarit décompresse après déchiffrement (D020)", async () => {
    await encryptPage(page, env);
    const html = await readFile(page, "utf8");
    const msg = html.match(/"staticryptEncryptedMsgUniqueVariableName":"([0-9a-f]+)"/)![1]!;
    const { decoded } = await codec.decode(
      msg,
      await cryptoEngine.hashPassword(PASSWORD, SALT),
      SALT,
    );
    expect(decoded).toBe(packPage(PLAIN));
    expect(gunzipSync(Buffer.from(decoded!, "base64")).toString("utf8")).toBe(PLAIN);
    expect(html).toContain('new DecompressionStream("gzip")');
  });

  it("chiffre la page sans les polices que porte déjà le gabarit (D038)", async () => {
    const { data } = await embeddedFontFaces();
    const faces = data
      .map((font) => `@font-face{font-family:X;src:url(data:font/woff2;base64,${font})}`)
      .join("");
    await writeFile(page, PLAIN.replace("<body>", `<head><style>${faces}</style></head><body>`));
    await encryptPage(page, env);
    const html = await readFile(page, "utf8");
    const msg = html.match(/"staticryptEncryptedMsgUniqueVariableName":"([0-9a-f]+)"/)![1]!;
    const { decoded } = await codec.decode(
      msg,
      await cryptoEngine.hashPassword(PASSWORD, SALT),
      SALT,
    );
    const plain = gunzipSync(Buffer.from(decoded!, "base64")).toString("utf8");
    expect(plain).toContain(`<style></style>${SHARED_FONTS}`);
    expect(plain).not.toContain("data:font/woff2");
    for (const font of data) expect(html.split(font)).toHaveLength(2);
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
    [{ STATICRYPT_PASSWORD: "trop court", STATICRYPT_SALT: SALT }],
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
