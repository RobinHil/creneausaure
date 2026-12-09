import { PARIS, localDateTime, zonedToInstant } from "./time.ts";

/** Fenêtre affichée, en dates civiles de Paris (AAAA-MM-JJ) incluses. */
export interface ScheduleWindow {
  start: string;
  end: string;
}

const DAY = 86_400_000;

function parseDate(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

function dateMillis(date: string): number {
  const { year, month, day } = parseDate(date);
  return Date.UTC(year, month - 1, day);
}

export function addDays(date: string, days: number): string {
  return new Date(dateMillis(date) + days * DAY).toISOString().slice(0, 10);
}

/** Date civile de Paris à cet instant. */
export function parisDate(instant: Date): string {
  const t = localDateTime(instant, PARIS);
  return `${String(t.year).padStart(4, "0")}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
}

/** Rang du jour dans la semaine ISO: 0 pour lundi, 6 pour dimanche. */
export function daysSinceMonday(date: string): number {
  // getUTCDay: 0 pour dimanche
  return (new Date(dateMillis(date)).getUTCDay() + 6) % 7;
}

/** Du lundi de la semaine précédente au dimanche de la semaine suivante. */
export function scheduleWindow(now: Date): ScheduleWindow {
  const today = parisDate(now);
  const monday = addDays(today, -daysSinceMonday(today));
  return { start: addDays(monday, -7), end: addDays(monday, 13) };
}

/** Jour voisin dans la fenêtre, ou null au-delà de ses bornes. */
export function stepDay(date: string, delta: -1 | 1, window: ScheduleWindow): string | null {
  const next = addDays(date, delta);
  return next < window.start || next > window.end ? null : next;
}

/** Rang de la semaine de cette date dans la fenêtre: 0 précédente, 1 en cours, 2 suivante. */
export function weekIndex(date: string, window: ScheduleWindow): number {
  return Math.floor((dateMillis(date) - dateMillis(window.start)) / (7 * DAY));
}

/** Même jour de la semaine, dans la semaine de ce rang. */
export function moveToWeek(date: string, week: number, window: ScheduleWindow): string {
  return addDays(date, 7 * (week - weekIndex(date, window)));
}

/** Même jour de la semaine voisine, ou null au-delà des trois semaines de la fenêtre. */
export function stepWeek(date: string, delta: -1 | 1, window: ScheduleWindow): string | null {
  const week = weekIndex(date, window) + delta;
  return week < 0 || week > 2 ? null : moveToWeek(date, week, window);
}

/** Bornes de la fenêtre en instants: de minuit au début à minuit après la fin. */
export function windowBounds(window: ScheduleWindow): { from: Date; until: Date } {
  const midnight = (date: string) =>
    zonedToInstant({ ...parseDate(date), hour: 0, minute: 0, second: 0 }, PARIS);
  return { from: midnight(window.start), until: midnight(addDays(window.end, 1)) };
}
