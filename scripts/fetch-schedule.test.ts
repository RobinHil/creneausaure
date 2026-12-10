import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { buildSnapshot, feedUrls, withStartDate, writeSnapshot } from "./fetch-schedule.ts";

const fixtures = join(import.meta.dirname, "..", "fixtures", "ics");
const script = join(import.meta.dirname, "fetch-schedule.ts");

// Mercredi 9 décembre 2026, 00:31 à Paris
const now = new Date("2026-12-08T23:31:00Z");

// Jeton fictif placé dans le chemin, comme dans les liens Zeus
const TOKEN = "jeton-de-test";

describe("withStartDate", () => {
  it("ajoute startDate avec ? ou & selon la requête existante", () => {
    expect(withStartDate("https://zeus.test/api/group/1/ics/jeton", "2026-11-30")).toBe(
      "https://zeus.test/api/group/1/ics/jeton?startDate=2026-11-30",
    );
    expect(withStartDate("https://zeus.test/ics?lang=fr", "2026-11-30")).toBe(
      "https://zeus.test/ics?lang=fr&startDate=2026-11-30",
    );
    expect(withStartDate("https://zeus.test/ics?", "2026-11-30")).toBe(
      "https://zeus.test/ics?startDate=2026-11-30",
    );
  });
});

describe("feedUrls", () => {
  it("lit une URL par ligne, ignore les lignes vides et garde leur numéro", () => {
    expect(feedUrls("https://a.test/1\r\n\n  https://a.test/2  \n\n")).toEqual([
      { line: 1, url: "https://a.test/1" },
      { line: 3, url: "https://a.test/2" },
    ]);
  });
});

/** Lance le script comme bun run fetch, hors du dépôt pour ne pas lire un .env local. */
function runFetch(
  cwd: string,
  env: Record<string, string>,
): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("bun", ["--no-env-file", script, "snapshot.json"], {
      cwd,
      env: { PATH: process.env.PATH, ...env },
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, output }));
  });
}

/** Toutes les traces d'une erreur: message, pile, cause et propriétés. */
function everything(error: unknown): string {
  return JSON.stringify(error, Object.getOwnPropertyNames(error as object));
}

describe("bun run fetch sur des flux servis localement", () => {
  let server: Server;
  let base: string;
  let feed: (name: string) => string;
  let unreachable: string;
  const requests: string[] = [];

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      requests.push(req.url ?? "");
      const name = new URL(req.url ?? "/", "http://localhost").pathname.split("/").pop();
      if (name === "503") return res.writeHead(503).end("Service Unavailable");
      if (name === "lent") return; // ne répond jamais
      if (name === "html") {
        return res
          .writeHead(200, { "content-type": "text/html" })
          .end(`<!DOCTYPE html>\n<html><body>Erreur pour ${req.url}</body></html>\n`);
      }
      try {
        const body = await readFile(join(fixtures, name ?? ""));
        res.writeHead(200, { "content-type": "text/calendar; charset=utf-8" }).end(body);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    feed = (name) => `${base}/api/group/42/ics/${TOKEN}/${name}`;

    // Port libéré juste après l'écoute: la connexion y est refusée
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const port = (closed.address() as AddressInfo).port;
    await new Promise((resolve) => closed.close(resolve));
    unreachable = `http://127.0.0.1:${port}/api/group/42/ics/${TOKEN}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  async function tempDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "creneausaure-"));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    return dir;
  }

  it("écrit snapshot.json avec la fenêtre, les deux classes et leurs cours", async () => {
    const file = join(await tempDir(), "snapshot.json");
    const env = {
      ICS_CYBER: `${base}/cyber.ics\n\n${base}/cyber-extra.ics?groupe=2\n`,
      ICS_DEV: `${base}/dev.ics`,
    };
    requests.length = 0;
    await writeSnapshot(file, env, now);
    const snapshot = JSON.parse(await readFile(file, "utf8")) as Snapshot;

    expect(requests.sort()).toEqual([
      "/cyber-extra.ics?groupe=2&startDate=2026-11-30",
      "/cyber.ics?startDate=2026-11-30",
      "/dev.ics?startDate=2026-11-30",
    ]);
    expect(snapshot.generatedAt).toBe("2026-12-09T00:31:00+01:00");
    expect(snapshot.windowStart).toBe("2026-11-30");
    expect(snapshot.windowEnd).toBe("2026-12-20");
    expect(snapshot.classes).toEqual([
      { id: "cyber", label: "Cyber" },
      { id: "dev", label: "Dev" },
    ]);
    // triés par début puis par classe, doublons et cours hors fenêtre retirés
    expect(snapshot.courses.map((c) => [c.start, c.classId, c.title])).toEqual([
      ["2026-12-01T09:00:00+01:00", "cyber", "Investigation numérique"],
      ["2026-12-07T14:00:00+01:00", "dev", "Développement web"],
      ["2026-12-08T13:00:00+01:00", "cyber", "TP Réseau"],
      ["2026-12-09T08:30:00+01:00", "cyber", "Cryptographie appliquée"],
      ["2026-12-09T08:30:00+01:00", "dev", "Algorithmique"],
      ["2026-12-10T10:00:00+01:00", "cyber", "Anglais"],
      ["2026-12-10T13:30:00+01:00", "dev", "Soutenances de projet"],
    ]);
    // seul le titre qui contient un mot-clé d'examen est marqué
    expect(snapshot.courses.filter((c) => c.isExam).map((c) => c.uid)).toEqual([
      "dev-soutenance-1210@fixture.test",
    ]);
    expect(snapshot.courses[2]).toEqual({
      uid: "cyber-reseau-1208@fixture.test",
      classId: "cyber",
      title: "TP Réseau",
      start: "2026-12-08T13:00:00+01:00",
      end: "2026-12-08T16:00:00+01:00",
      rooms: [],
      teacher: "Alan Turing",
      activityType: "TP",
      graded: false,
      online: false,
      onlineUrl: "",
      description: "Intervenant : Alan Turing\nApporter son ordinateur.",
      isExam: false,
      allDay: false,
    });
    expect(snapshot.courses[4]).toMatchObject({
      end: "2026-12-09T10:30:00+01:00",
      rooms: ["Amphi Fictif"],
      teacher: "Edsger Dijkstra",
    });
  });

  it("réussit avec une liste vide pour une classe sans cours dans la fenêtre", async () => {
    const file = join(await tempDir(), "snapshot.json");
    const snapshot = await writeSnapshot(
      file,
      { ICS_CYBER: feed("cyber.ics"), ICS_DEV: feed("vacances.ics") },
      now,
    );
    expect(snapshot.courses.filter((c) => c.classId === "dev")).toEqual([]);
    expect(snapshot.courses.filter((c) => c.classId === "cyber")).toHaveLength(3);
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual(snapshot);
  });

  it("sort en erreur sur une réponse 503 sans laisser de fichier", async () => {
    const dir = await tempDir();
    const { code, output } = await runFetch(dir, {
      ICS_CYBER: feed("cyber.ics"),
      ICS_DEV: `${feed("dev.ics")}\n\n${feed("503")}`,
    });
    expect(code).not.toBe(0);
    expect(output.trim()).toBe("Flux dev (ICS_DEV, ligne 3): réponse HTTP 503");
    expect(await readdir(dir)).toEqual([]);
  });

  it.each([
    ["une page HTML", "html"],
    ["un ICS tronqué", "tronque.ics"],
  ])("échoue sur %s en nommant la classe", async (_, name) => {
    const env = { ICS_CYBER: feed(name), ICS_DEV: feed("dev.ics") };
    const error = await buildSnapshot(env, now).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("Flux cyber (ICS_CYBER, ligne 1): ICS invalide");
    expect(everything(error)).not.toContain(TOKEN);
  });

  it("n'affiche ni l'URL ni le jeton sur une erreur réseau", async () => {
    const dir = await tempDir();
    const { code, output } = await runFetch(dir, {
      ICS_CYBER: unreachable,
      ICS_DEV: feed("dev.ics"),
    });
    expect(code).not.toBe(0);
    expect(output.trim()).toMatch(/^Flux cyber \(ICS_CYBER, ligne 1\): erreur réseau( \(\w+\))?$/);
    expect(output).not.toContain(TOKEN);
    expect(output).not.toContain("127.0.0.1");
    expect(await readdir(dir)).toEqual([]);
  });

  it("n'expose pas l'URL sur un délai dépassé", async () => {
    const env = { ICS_CYBER: feed("cyber.ics"), ICS_DEV: `\n${feed("lent")}` };
    const error = await buildSnapshot(env, now, 200).catch((e: unknown) => e);
    expect((error as Error).message).toBe("Flux dev (ICS_DEV, ligne 2): délai de 0.2 s dépassé");
    expect(everything(error)).not.toContain(TOKEN);
    expect(everything(error)).not.toContain("127.0.0.1");
  });

  it.each([
    ["ICS_CYBER", { ICS_DEV: "https://zeus.test/dev" }],
    ["ICS_CYBER", { ICS_CYBER: " \n\n", ICS_DEV: "https://zeus.test/dev" }],
    ["ICS_DEV", { ICS_CYBER: "https://zeus.test/cyber" }],
    ["ICS_DEV", { ICS_CYBER: "https://zeus.test/cyber", ICS_DEV: "" }],
  ])("échoue avec %s manquant", async (name, env) => {
    await expect(buildSnapshot(env, now)).rejects.toThrow(`${name} manquant`);
  });
});
