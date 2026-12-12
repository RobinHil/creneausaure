// Cours communs à plusieurs classes: Zeus donne le même UID au même cours dans chaque flux
// (docs/ZEUS-ICS.md, Requête), et chaque classe garde sa copie dans le snapshot.
import { createContext, useContext } from "react";
import { CLASSES, type ClassId, type Course } from "./snapshot.ts";

/** Classes de chaque cours commun à au moins deux classes, dans l'ordre de CLASSES. */
export function sharedClasses(courses: readonly Course[]): ReadonlyMap<string, ClassId[]> {
  const byUid = new Map<string, Set<ClassId>>();
  for (const course of courses) {
    const classes = byUid.get(course.uid) ?? new Set();
    byUid.set(course.uid, classes.add(course.classId));
  }
  const shared = new Map<string, ClassId[]>();
  for (const [uid, classes] of byUid) {
    if (classes.size > 1)
      shared.set(
        uid,
        CLASSES.map((c) => c.id).filter((id) => classes.has(id)),
      );
  }
  return shared;
}

/** Cours communs du snapshot affiché, posés une fois par l'application. */
export const SharedCourses = createContext<ReadonlyMap<string, ClassId[]>>(new Map());

/** Autres classes qui suivent ce cours; vide pour un cours d'une seule classe. */
export function useOtherClasses(course: Pick<Course, "uid" | "classId">): ClassId[] {
  const classes = useContext(SharedCourses).get(course.uid) ?? [];
  return classes.filter((id) => id !== course.classId);
}
