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

/** Du lundi de la semaine précédente au dimanche de la semaine suivante. */
export function scheduleWindow(now: Date): ScheduleWindow {
  const today = parisDate(now);
  // getUTCDay: 0 pour dimanche; on ramène au lundi de la semaine ISO.
  const sinceMonday = (new Date(dateMillis(today)).getUTCDay() + 6) % 7;
  const monday = addDays(today, -sinceMonday);
  return { start: addDays(monday, -7), end: addDays(monday, 13) };
}

/** Bornes de la fenêtre en instants: de minuit au début à minuit après la fin. */
export function windowBounds(window: ScheduleWindow): { from: Date; until: Date } {
  const midnight = (date: string) =>
    zonedToInstant({ ...parseDate(date), hour: 0, minute: 0, second: 0 }, PARIS);
  return { from: midnight(window.start), until: midnight(addDays(window.end, 1)) };
}
