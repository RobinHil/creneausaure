import ICAL from "ical.js";
import { isExamTitle } from "./exam.ts";
import type { ClassId, Course } from "./snapshot.ts";
import { PARIS, isTimeZone, toParisIso, zonedToInstant } from "./time.ts";

type Time = InstanceType<typeof ICAL.Time>;
type Component = InstanceType<typeof ICAL.Component>;

// Ligne de DESCRIPTION qui nomme l'enseignant, par exemple "Intervenant : Ada Lovelace".
// Ni \s* en tête ni capture paresseuse suivie de \s*$: les deux rendent la
// recherche quadratique sur une longue suite de blancs venue du flux. Les blancs
// de tête sont ceux de \s sans les fins de ligne (\n, \r, U+2028, U+2029), après
// lesquelles ^ s'applique aussi.
const TEACHER_LINE =
  /^[\t\v\f\ufeff\p{Zs}]*(?:enseignant|intervenant|professeur|formateur|teacher)s?\s*:\s*(.+)$/imu;

/**
 * Instant d'une date ICS. Les heures UTC sont prises telles quelles; les
 * autres sont lues dans leur TZID s'il est un fuseau IANA connu, sinon à Paris
 * (heures flottantes, TZID propriétaires).
 */
function toInstant(time: Time, tzid: string | null): Date {
  if (time.zone === ICAL.Timezone.utcTimezone) {
    return new Date(
      Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second),
    );
  }
  const zone = tzid && isTimeZone(tzid) ? tzid : PARIS;
  return zonedToInstant(
    {
      year: time.year,
      month: time.month,
      day: time.day,
      hour: time.hour,
      minute: time.minute,
      second: time.second,
    },
    zone,
  );
}

function tzidOf(vevent: Component, name: string): string | null {
  const tzid = vevent.getFirstProperty(name)?.getParameter("tzid");
  return typeof tzid === "string" ? tzid : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Durée à partir de laquelle un événement en heures est une période: Zeus
 * n'utilise jamais VALUE=DATE et donne ses périodes de 00:00 à 22:45 ou 23:45
 * (docs/ZEUS-ICS.md, Périodes sur une ou plusieurs journées, D021).
 */
const PERIOD_MIN_HOURS = 20;

/** Journée entière (VALUE=DATE) ou événement d'au moins 20 heures. */
function isPeriod(event: InstanceType<typeof ICAL.Event>, start: Date, end: Date): boolean {
  return event.startDate.isDate || end.getTime() - start.getTime() >= PERIOD_MIN_HOURS * 3_600_000;
}

/**
 * Correspondance entre un VEVENT et un cours, seul endroit qui suppose la
 * forme des flux Zeus (docs/ZEUS-ICS.md, Forme des flux): salle dans LOCATION.
 * Les vrais flux ne nomment aucun enseignant; le CN de ORGANIZER ou une ligne
 * "Intervenant : ..." de DESCRIPTION le donneraient si Zeus en ajoutait un.
 */
function eventToCourse(vevent: Component, classId: ClassId): Course {
  const event = new ICAL.Event(vevent);
  const startTzid = tzidOf(vevent, "dtstart");
  const endTzid = vevent.hasProperty("dtend") ? tzidOf(vevent, "dtend") : startTzid;
  const description = text(event.description);
  const organizerName = text(vevent.getFirstProperty("organizer")?.getParameter("cn"));
  const title = text(event.summary);
  // Une date seule (VALUE=DATE) est lue à minuit à Paris: fin exclusive au lendemain 00:00.
  const start = toInstant(event.startDate, startTzid);
  const end = toInstant(event.endDate, endTzid);
  return {
    uid: text(event.uid),
    classId,
    title,
    start: toParisIso(start),
    end: toParisIso(end),
    room: text(event.location),
    teacher: organizerName || (TEACHER_LINE.exec(description)?.[1].trim() ?? ""),
    description,
    isExam: isExamTitle(title),
    allDay: isPeriod(event, start, end),
  };
}

/** Garde la première occurrence de chaque UID. */
export function uniqueByUid(courses: Course[]): Course[] {
  const seen = new Set<string>();
  return courses.filter((c) => !seen.has(c.uid) && seen.add(c.uid));
}

/**
 * Cours d'un flux ICS qui chevauchent [from, until), sans doublon d'UID,
 * dans l'ordre du flux. Lève une erreur si le texte n'est pas un VCALENDAR
 * unique et complet (page HTML, réponse vide ou tronquée).
 */
export function parseCourses(ics: string, classId: ClassId, from: Date, until: Date): Course[] {
  const parsed: unknown = ICAL.parse(ics);
  // ical.js accepte une chaîne vide ([]) et plusieurs calendriers ([[...], [...]])
  if (!Array.isArray(parsed) || parsed[0] !== "vcalendar") {
    throw new Error("le flux n'est pas un VCALENDAR");
  }
  const calendar = new ICAL.Component(parsed);
  const courses = calendar
    .getAllSubcomponents("vevent")
    .map((vevent) => eventToCourse(vevent, classId))
    .filter((c) => Date.parse(c.start) < until.getTime() && Date.parse(c.end) > from.getTime());
  return uniqueByUid(courses);
}
