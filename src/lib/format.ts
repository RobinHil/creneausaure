// Libellés de dates et d'heures affichés, toujours à l'heure de Paris.
import { PARIS, localDateTime } from "./time.ts";

const dayTitle = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const shortDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: PARIS,
  day: "numeric",
  month: "short",
});

/** "mercredi 9 décembre" pour une date civile AAAA-MM-JJ. */
export function formatDayTitle(date: string): string {
  return dayTitle.format(new Date(`${date}T00:00:00Z`));
}

/** "08:30", heure de Paris sur 24 h. */
export function formatTime(instant: Date): string {
  const { hour, minute } = localDateTime(instant, PARIS);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** "mis à jour le 9 déc. à 00:31" depuis generatedAt. */
export function formatUpdatedAt(iso: string): string {
  const instant = new Date(iso);
  return `mis à jour le ${shortDate.format(instant)} à ${formatTime(instant)}`;
}
