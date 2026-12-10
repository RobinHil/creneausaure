// Format de snapshot.json (docs/SPEC.md, Modèle de données), partagé entre le
// script de récupération et la page.

export type ClassId = "cyber" | "dev";

export interface SchoolClass {
  id: ClassId;
  label: string;
}

export interface Course {
  uid: string;
  classId: ClassId;
  title: string;
  /** ISO 8601 avec le décalage de Paris */
  start: string;
  end: string;
  /** Chaîne vide si absente */
  room: string;
  teacher: string;
  description: string;
  /** Titre contenant un mot-clé d'examen (src/lib/exam.ts) */
  isExam: boolean;
  /**
   * Période d'une ou plusieurs journées (entreprise, férié, révisions): affichée
   * en bandeau sur chaque jour qu'elle couvre plutôt que sur l'axe horaire.
   */
  allDay: boolean;
}

export interface Snapshot {
  /** ISO 8601 avec le décalage de Paris */
  generatedAt: string;
  /** Lundi de la semaine précédente, AAAA-MM-JJ */
  windowStart: string;
  /** Dimanche de la semaine suivante, AAAA-MM-JJ */
  windowEnd: string;
  classes: SchoolClass[];
  courses: Course[];
}

export const CLASSES: readonly SchoolClass[] = [
  { id: "cyber", label: "Cyber" },
  { id: "dev", label: "Dev" },
];

const classRank = (id: ClassId) => CLASSES.findIndex((c) => c.id === id);

/** Ordre du snapshot: début, puis classe (cyber avant dev), puis UID. */
export function compareCourses(a: Course, b: Course): number {
  return (
    Date.parse(a.start) - Date.parse(b.start) ||
    classRank(a.classId) - classRank(b.classId) ||
    a.uid.localeCompare(b.uid)
  );
}
