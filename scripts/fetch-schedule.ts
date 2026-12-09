// Lit les flux ICS Zeus des deux classes et écrit snapshot.json
// (bun run fetch [fichier]). Les URL viennent de ICS_CYBER et ICS_DEV, une par
// ligne; elles ne doivent jamais apparaître dans un message: chaque échec est
// désigné par sa classe et son numéro de ligne dans le secret.
import { rename, rm, writeFile } from "node:fs/promises";
import { parseCourses, uniqueByUid } from "../src/lib/ics.ts";
import { CLASSES, compareCourses, type ClassId, type Snapshot } from "../src/lib/snapshot.ts";
import { toParisIso } from "../src/lib/time.ts";
import { scheduleWindow, windowBounds } from "../src/lib/window.ts";

/** Délai maximal d'une requête vers Zeus, réponse complète comprise. */
export const FETCH_TIMEOUT_MS = 30_000;

const SECRETS: Record<ClassId, string> = { cyber: "ICS_CYBER", dev: "ICS_DEV" };

export interface FeedUrl {
  /** Numéro de ligne dans le secret, à partir de 1, lignes vides comprises. */
  line: number;
  url: string;
}

/** URL d'un secret, une par ligne, lignes vides ignorées. */
export function feedUrls(secret: string): FeedUrl[] {
  return secret
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, url: line.trim() }))
    .filter(({ url }) => url !== "");
}

/** Ajoute startDate à l'URL, après ? ou & selon qu'elle a déjà une requête. */
export function withStartDate(url: string, date: string): string {
  const separator = !url.includes("?") ? "?" : /[?&]$/.test(url) ? "" : "&";
  return `${url}${separator}startDate=${date}`;
}

/**
 * Cause d'un échec de fetch, sans rien reprendre du message d'origine: Bun et
 * Node y mettent l'URL, et Bun la recopie aussi dans la propriété path.
 */
function networkFailure(error: unknown, timeoutMs: number): string {
  if (error instanceof Error && error.name === "TimeoutError") {
    return `délai de ${timeoutMs / 1000} s dépassé`;
  }
  const { code, cause } = (error ?? {}) as { code?: unknown; cause?: { code?: unknown } };
  const reason = code ?? cause?.code;
  return typeof reason === "string" && /^\w+$/.test(reason)
    ? `erreur réseau (${reason})`
    : "erreur réseau";
}

async function download(url: string, label: string, timeoutMs: number): Promise<string> {
  if (!URL.canParse(url)) throw new Error(`${label}: URL invalide`);
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (response.ok) return await response.text();
  } catch (error) {
    throw new Error(`${label}: ${networkFailure(error, timeoutMs)}`);
  }
  throw new Error(`${label}: réponse HTTP ${response.status}`);
}

export async function buildSnapshot(
  env: Record<string, string | undefined>,
  now: Date,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Snapshot> {
  const window = scheduleWindow(now);
  const { from, until } = windowBounds(window);
  // Secrets vérifiés avant toute requête
  const feeds = CLASSES.map(({ id }) => {
    const urls = feedUrls(env[SECRETS[id]] ?? "");
    if (urls.length === 0) throw new Error(`${SECRETS[id]} manquant`);
    return { id, urls };
  });
  const perClass = await Promise.all(
    feeds.map(async ({ id, urls }) => {
      const courses = await Promise.all(
        urls.map(async ({ line, url }) => {
          const label = `Flux ${id} (${SECRETS[id]}, ligne ${line})`;
          const ics = await download(withStartDate(url, window.start), label, timeoutMs);
          try {
            return parseCourses(ics, id, from, until);
          } catch {
            // Le détail d'ical.js cite le contenu reçu, qui peut reprendre l'URL
            throw new Error(`${label}: ICS invalide`);
          }
        }),
      );
      return uniqueByUid(courses.flat());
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

/** Écrit le snapshot d'un bloc: en cas d'échec, aucun fichier n'est laissé. */
export async function writeSnapshot(
  file: string,
  env: Record<string, string | undefined>,
  now: Date,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Snapshot> {
  const snapshot = await buildSnapshot(env, now, timeoutMs);
  const partial = `${file}.partial`;
  try {
    await writeFile(partial, `${JSON.stringify(snapshot, null, 2)}\n`);
    await rename(partial, file);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  return snapshot;
}

if (import.meta.main) {
  const file = process.argv[2] ?? "snapshot.json";
  try {
    const snapshot = await writeSnapshot(file, process.env, new Date());
    console.log(
      `${file}: ${snapshot.courses.length} cours du ${snapshot.windowStart} au ${snapshot.windowEnd}`,
    );
  } catch (error) {
    // Le message seul, jamais la pile ni les propriétés de l'erreur
    console.error(error instanceof Error ? error.message : "Échec de la récupération");
    process.exitCode = 1;
  }
}
