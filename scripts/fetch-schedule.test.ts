import { readFile, mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Snapshot } from "../src/lib/snapshot.ts";
import { feedUrls, withStartDate, writeSnapshot } from "./fetch-schedule.ts";

const fixtures = join(import.meta.dirname, "..", "fixtures", "ics");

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
  it("lit une URL par ligne et ignore les lignes vides", () => {
    expect(feedUrls("https://a.test/1\r\n\n  https://a.test/2  \n\n")).toEqual([
      "https://a.test/1",
      "https://a.test/2",
    ]);
  });
});

describe("bun run fetch sur des flux servis localement", () => {
  let server: Server;
  let base: string;
  let dir: string;
  const requests: string[] = [];

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      requests.push(req.url ?? "");
      const name = new URL(req.url ?? "/", "http://localhost").pathname.slice(1);
      try {
        const body = await readFile(join(fixtures, name));
        res.writeHead(200, { "content-type": "text/calendar; charset=utf-8" }).end(body);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    dir = await mkdtemp(join(tmpdir(), "creneausaure-"));
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  it("écrit snapshot.json avec la fenêtre, les deux classes et leurs cours", async () => {
    const file = join(dir, "snapshot.json");
    const env = {
      ICS_CYBER: `${base}/cyber.ics\n\n${base}/cyber-extra.ics?groupe=2\n`,
      ICS_DEV: `${base}/dev.ics`,
    };
    // mercredi 9 décembre 2026, 00:31 à Paris
    await writeSnapshot(file, env, new Date("2026-12-08T23:31:00Z"));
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
    ]);
    expect(snapshot.courses[2]).toEqual({
      uid: "cyber-reseau-1208@fixture.test",
      classId: "cyber",
      title: "TP Réseau",
      start: "2026-12-08T13:00:00+01:00",
      end: "2026-12-08T16:00:00+01:00",
      room: "",
      teacher: "Alan Turing",
      description: "Intervenant : Alan Turing\nApporter son ordinateur.",
    });
    expect(snapshot.courses[4]).toMatchObject({
      end: "2026-12-09T10:30:00+01:00",
      room: "Amphi Fictif",
      teacher: "Edsger Dijkstra",
    });
  });
});
