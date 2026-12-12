// Libellés affichés des dates, toujours à l'heure de Paris, et des champs d'un cours.
import { examLabel } from "./exam.ts";
import { CLASSES, type ClassId, type Course } from "./snapshot.ts";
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

const shortWeekday = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short" });

/** "mercredi 9 décembre" pour une date civile AAAA-MM-JJ. */
export function formatDayTitle(date: string): string {
  return dayTitle.format(new Date(`${date}T00:00:00Z`));
}

/** "mer. 9 décembre": forme abrégée du titre, quand la forme complète ne tient pas. */
export function formatShortDayTitle(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  return `${shortWeekday.format(day)} ${dayMonth.format(day)}`;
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

const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** "Mercredi 9", tête de jour de la vue semaine. */
export function formatDayHead(date: string): string {
  return `${WEEKDAYS[daysSinceMonday(date)]} ${Number(date.slice(8))}`;
}

/** "Mer 9": forme abrégée de la tête de jour, quand la forme complète ne tient pas. */
export function formatShortDayHead(date: string): string {
  return `${WEEKDAYS[daysSinceMonday(date)].slice(0, 3)} ${Number(date.slice(8))}`;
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

/** Espace insécable: "2 h" ne se coupe jamais entre le nombre et l'unité. */
const NBSP = "\u00a0";

/** "2 h", "1 h 30", "45 min": durée d'un cours, pour le détail, sur une seule ligne. */
export function formatDuration(course: Pick<Course, "start" | "end">): string {
  const minutes = Math.round((Date.parse(course.end) - Date.parse(course.start)) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  if (hours === 0) return `${minutes}${NBSP}min`;
  return rest === "00" ? `${hours}${NBSP}h` : `${hours}${NBSP}h${NBSP}${rest}`;
}

/** Intitulés Zeus en majuscules rendus lisibles; les autres titres restent tels quels. */
const READABLE_TITLES = new Map([["ENTREPRISE", "En entreprise"]]);

/** Titre affiché d'un cours ou d'une période: "En entreprise" pour "ENTREPRISE". */
export function formatTitle(course: Pick<Course, "title">): string {
  return READABLE_TITLES.get(course.title) ?? course.title;
}

/** Mention d'un cours en distanciel, à la place de la salle. */
export const ONLINE = "Distanciel";

/** "TP noté", "TD", "Noté": type d'activité et notation; vide sans l'un ni l'autre. */
export function formatActivity(course: Pick<Course, "activityType" | "graded">): string {
  if (!course.graded) return course.activityType;
  return course.activityType ? `${course.activityType} noté` : "Noté";
}

const hasWord = (text: string, word: string) =>
  new RegExp(`(?<!\\p{L})${word}s?(?!\\p{L})`, "u").test(text);

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Pastille de la carte: le type d'activité, sauf quand l'intitulé le dit déjà
 * ("TP Réseaux") sans rien ajouter (notation), ou que l'étiquette d'examen le dit
 * ("TP noté").
 */
export function activityBadge(
  course: Pick<Course, "title" | "description" | "activityType" | "graded" | "isExam">,
): string {
  const activity = formatActivity(course);
  const exam = examLabel(course);
  if (activity && exam && fold(exam.label).includes(fold(activity))) return "";
  if (!course.graded && course.activityType && hasWord(course.title, course.activityType))
    return "";
  return activity;
}

/**
 * Description affichée dans le détail: vide quand elle ne fait que répéter le type
 * d'activité déjà montré ("TP Noté").
 */
export function extraDescription(
  course: Pick<Course, "description" | "activityType" | "graded">,
): string {
  const activity = formatActivity(course);
  return activity && fold(course.description) === fold(activity) ? "" : course.description;
}

/** Lieu d'une carte: "Distanciel", ou les salles séparées par des virgules. */
export function formatPlace(course: Pick<Course, "online" | "rooms">): string {
  return course.online ? ONLINE : course.rooms.join(", ");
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

const classLabel = (id: ClassId) => CLASSES.find((c) => c.id === id)?.label ?? id;

/** "Cours commun avec Dev": autres classes qui suivent le cours; vide sans autre classe. */
export function formatShared(others: readonly ClassId[]): string {
  if (others.length === 0) return "";
  const names = others.map(classLabel);
  const list =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} et ${names.at(-1)}`;
  return `Cours commun avec ${list}`;
}

/**
 * Nom accessible d'une carte (docs/DESIGN.md, Accessibilité): la classe, puis le texte
 * visible de la carte dans son ordre, pour qu'une commande vocale qui le lit la trouve
 * (WCAG 2.5.3), étiquette d'examen complète comprise: "Cyber, Partiel, Partiel
 * Cryptographie, 10:15 - 12:15, Amphi 4", "Dev, TP noté, Projet web, 14:00 - 17:00,
 * VJ-110", "Cyber, Veille, 18:00 - 19:30, Distanciel", ou pour une période "Cyber, En
 * entreprise, toute la journée"; les marques sans texte à la fin ("cours commun avec
 * Dev"). Sans `activity`, la pastille de type, masquée sur une carte trop courte, n'y
 * figure pas.
 */
export function formatCourseLabel(
  course: Course,
  { activity = true, others = [] as readonly ClassId[] } = {},
): string {
  const when = course.allDay ? ALL_DAY : formatTimeRange(course);
  const shared = formatShared(others);
  return [
    classLabel(course.classId),
    examLabel(course)?.label,
    activity && !course.allDay && activityBadge(course),
    formatTitle(course),
    when,
    formatPlace(course),
    shared && `${shared.charAt(0).toLowerCase()}${shared.slice(1)}`,
  ]
    .filter(Boolean)
    .join(", ");
}
