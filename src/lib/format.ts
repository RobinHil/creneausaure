// Libellés de dates et d'heures affichés, toujours à l'heure de Paris.
import { CLASSES, type Course } from "./snapshot.ts";
import { PARIS, localDateTime } from "./time.ts";
import { addDays, daysSinceMonday } from "./window.ts";

const dayTitle = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const dayMonth = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});

const shortDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: PARIS,
  day: "numeric",
  month: "short",
});

const courseDay = new Intl.DateTimeFormat("fr-FR", {
  timeZone: PARIS,
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** "mercredi 9 décembre" pour une date civile AAAA-MM-JJ. */
export function formatDayTitle(date: string): string {
  return dayTitle.format(new Date(`${date}T00:00:00Z`));
}

/** "Semaine du 7 au 11 décembre": du lundi au vendredi de la semaine de ce lundi. */
export function formatWeekTitle(monday: string): string {
  const [from, to] = [monday, addDays(monday, 4)].map((date) =>
    dayMonth.formatToParts(new Date(`${date}T00:00:00Z`)),
  );
  const part = (parts: Intl.DateTimeFormatPart[], type: "day" | "month") =>
    parts.find((p) => p.type === type)?.value;
  const sameMonth = part(from, "month") === part(to, "month");
  const start = sameMonth ? part(from, "day") : `${part(from, "day")} ${part(from, "month")}`;
  return `Semaine du ${start} au ${part(to, "day")} ${part(to, "month")}`;
}

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** "Mer 9", tête de jour de la vue semaine. */
export function formatDayHead(date: string): string {
  return `${WEEKDAYS[daysSinceMonday(date)]} ${Number(date.slice(8))}`;
}

/** "08:30", heure de Paris sur 24 h. */
export function formatTime(instant: Date): string {
  const { hour, minute } = localDateTime(instant, PARIS);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** "10:15 - 12:15", plage horaire d'un cours telle que l'affiche sa carte. */
export function formatTimeRange(course: Pick<Course, "start" | "end">): string {
  return `${formatTime(new Date(course.start))} - ${formatTime(new Date(course.end))}`;
}

/** "Mercredi 9 décembre, 10:15 - 12:15", ligne des horaires du panneau de détail. */
export function formatCourseWhen(course: Pick<Course, "start" | "end">): string {
  const day = courseDay.format(new Date(course.start));
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${formatTimeRange(course)}`;
}

/** "9 déc. à 00:31", date et heure de Paris de generatedAt. */
export function formatUpdatedOn(iso: string): string {
  const instant = new Date(iso);
  return `${shortDate.format(instant)} à ${formatTime(instant)}`;
}

/** "mis à jour le 9 déc. à 00:31" depuis generatedAt. */
export function formatUpdatedAt(iso: string): string {
  return `mis à jour le ${formatUpdatedOn(iso)}`;
}

/**
 * Nom accessible d'une carte (docs/DESIGN.md, Accessibilité):
 * "Examen, Cyber, Partiel Cryptographie, 10:15 à 12:15, salle Amphi 4".
 */
export function formatCourseLabel(course: Course): string {
  const label = CLASSES.find((c) => c.id === course.classId)?.label ?? course.classId;
  const time = `${formatTime(new Date(course.start))} à ${formatTime(new Date(course.end))}`;
  return [
    course.isExam && "Examen",
    label,
    course.title,
    time,
    course.room && `salle ${course.room}`,
  ]
    .filter(Boolean)
    .join(", ");
}
