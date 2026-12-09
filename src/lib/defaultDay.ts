// Jour affiché à l'ouverture de la vue jour (docs/SPEC.md, parcours 9).
import { addDays, daysSinceMonday, parisDate } from "./window.ts";

/** Aujourd'hui à Paris, ou le lundi suivant un samedi ou un dimanche. */
export function defaultDay(now: Date): string {
  const today = parisDate(now);
  const rank = daysSinceMonday(today);
  return rank >= 5 ? addDays(today, 7 - rank) : today;
}
