// Conversions entre instants et heures locales d'un fuseau IANA, sans
// dépendre du fuseau de la machine qui exécute le code.

export const PARIS = "Europe/Paris";

export interface LocalDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export const DAY = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isTimeZone(timeZone: string): boolean {
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Heure locale affichée dans `timeZone` à l'instant donné. */
export function localDateTime(instant: Date, timeZone: string): LocalDateTime {
  const parts: Record<string, number> = {};
  for (const p of formatter(timeZone).formatToParts(instant)) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

function utcMillis(t: LocalDateTime): number {
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
}

/** Décalage du fuseau par rapport à UTC, en millisecondes, à cet instant. */
function offsetAt(instant: number, timeZone: string): number {
  const whole = Math.floor(instant / 1000) * 1000;
  return utcMillis(localDateTime(new Date(whole), timeZone)) - whole;
}

/**
 * Instant correspondant à une heure locale de `timeZone`. Une heure sautée au
 * passage à l'heure d'été est décalée d'une heure; une heure répétée en octobre
 * prend sa première occurrence.
 */
export function zonedToInstant(local: LocalDateTime, timeZone: string): Date {
  const wall = utcMillis(local);
  // Les changements d'heure sont espacés de bien plus d'un jour: les décalages
  // de la veille et du lendemain encadrent toute transition proche.
  const before = offsetAt(wall - DAY, timeZone);
  const after = offsetAt(wall + DAY, timeZone);
  const matches = [wall - before, wall - after].filter(
    (candidate) => utcMillis(localDateTime(new Date(candidate), timeZone)) === wall,
  );
  return new Date(matches.length > 0 ? Math.min(...matches) : wall - before);
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** ISO 8601 avec le décalage de Paris, par exemple 2026-12-09T08:30:00+01:00. */
export function toParisIso(instant: Date): string {
  const t = localDateTime(instant, PARIS);
  const offset = Math.round(offsetAt(instant.getTime(), PARIS) / 60000);
  const sign = offset < 0 ? "-" : "+";
  const abs = Math.abs(offset);
  return (
    `${pad(t.year, 4)}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:${pad(t.minute)}:${pad(t.second)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}
