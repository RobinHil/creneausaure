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

const capitalize = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Mention des bandeaux de période, à la place des horaires. */
export const ALL_DAY = "toute la journée";

/**
 * Ligne des horaires du panneau de détail: "Mercredi 9 décembre, 10:15 - 12:15" pour
 * un cours; pour une période, "Lundi 30 novembre, toute la journée" sur un seul jour,
 * "Du lundi 30 novembre au vendredi 4 décembre" sur plusieurs.
 */
export function formatCourseWhen(course: Pick<Course, "start" | "end" | "allDay">): string {
  const start = new Date(course.start);
  if (!course.allDay) return `${capitalize(courseDay.format(start))}, ${formatTimeRange(course)}`;
  // Dernier jour couvert: une fin à minuit pile appartient à la veille.
  const [first, last] = [start, new Date(Date.parse(course.end) - 1)].map((d) =>
    courseDay.format(d),
  );
  return first === last ? `${capitalize(first)}, ${ALL_DAY}` : `Du ${first} au ${last}`;
}

/** Intitulés Zeus en majuscules rendus lisibles; les autres titres restent tels quels. */
const READABLE_TITLES: Record<string, string> = { ENTREPRISE: "En entreprise" };

/** Titre affiché d'un cours ou d'une période: "En entreprise" pour "ENTREPRISE". */
export function formatTitle(course: Pick<Course, "title">): string {
  return READABLE_TITLES[course.title] ?? course.title;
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
 * Nom accessible d'une carte (docs/DESIGN.md, Accessibilité): la classe, puis le texte
 * visible de la carte dans son ordre, pour qu'une commande vocale qui le lit la trouve
 * (WCAG 2.5.3): "Cyber, Examen, Partiel Cryptographie, 10:15 - 12:15, Amphi 4", ou
 * pour une période "Cyber, En entreprise, toute la journée".
 */
export function formatCourseLabel(course: Course): string {
  const label = CLASSES.find((c) => c.id === course.classId)?.label ?? course.classId;
  const when = course.allDay ? ALL_DAY : formatTimeRange(course);
  return [label, course.isExam && "Examen", formatTitle(course), when, course.room]
    .filter(Boolean)
    .join(", ");
}
