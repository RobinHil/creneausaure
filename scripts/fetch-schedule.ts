// Lit les flux ICS Zeus des deux classes et écrit snapshot.json
// (bun run fetch [fichier]). Les URL viennent de ICS_CYBER et ICS_DEV, une par
// ligne; elles ne doivent jamais apparaître dans un message.
import { writeFile } from "node:fs/promises";
import { parseCourses, uniqueByUid } from "../src/lib/ics.ts";
import { CLASSES, compareCourses, type ClassId, type Snapshot } from "../src/lib/snapshot.ts";
import { toParisIso } from "../src/lib/time.ts";
import { scheduleWindow, windowBounds } from "../src/lib/window.ts";

const SECRETS: Record<ClassId, string> = { cyber: "ICS_CYBER", dev: "ICS_DEV" };

/** URL d'un secret, une par ligne, lignes vides ignorées. */
export function feedUrls(secret: string): string[] {
  return secret
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** Ajoute startDate à l'URL, après ? ou & selon qu'elle a déjà une requête. */
export function withStartDate(url: string, date: string): string {
  const separator = !url.includes("?") ? "?" : /[?&]$/.test(url) ? "" : "&";
  return `${url}${separator}startDate=${date}`;
}

async function download(url: string, classId: ClassId): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Flux ${classId}: réponse HTTP ${response.status}`);
  }
  return response.text();
}

export async function buildSnapshot(
  env: Record<string, string | undefined>,
  now: Date,
): Promise<Snapshot> {
  const window = scheduleWindow(now);
  const { from, until } = windowBounds(window);
  const perClass = await Promise.all(
    CLASSES.map(async ({ id }) => {
      const secret = env[SECRETS[id]];
      if (!secret?.trim()) throw new Error(`${SECRETS[id]} manquant`);
      const feeds = await Promise.all(
        feedUrls(secret).map(async (url) =>
          parseCourses(await download(withStartDate(url, window.start), id), id, from, until),
        ),
      );
      return uniqueByUid(feeds.flat());
    }),
  );
  return {
    generatedAt: toParisIso(now),
    windowStart: window.start,
    windowEnd: window.end,
    classes: [...CLASSES],
    courses: perClass.flat().sort(compareCourses),
  };
}

export async function writeSnapshot(
  file: string,
  env: Record<string, string | undefined>,
  now: Date,
): Promise<Snapshot> {
  const snapshot = await buildSnapshot(env, now);
  await writeFile(file, `${JSON.stringify(snapshot, null, 2)}\n`);
  return snapshot;
}

if (import.meta.main) {
  const file = process.argv[2] ?? "snapshot.json";
  const snapshot = await writeSnapshot(file, process.env, new Date());
  console.log(
    `${file}: ${snapshot.courses.length} cours du ${snapshot.windowStart} au ${snapshot.windowEnd}`,
  );
}
