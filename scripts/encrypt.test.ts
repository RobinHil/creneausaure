import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { encryptPage, readSecrets } from "./encrypt.ts";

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
