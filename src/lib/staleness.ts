// Données périmées (parcours 11): la nuit, un échec de Zeus laisse la version précédente en ligne.

/** Âge au-delà duquel la page signale ses données, en heures (docs/SPEC.md). */
export const STALE_AFTER_HOURS = 36;

const HOUR = 3_600_000;

/** Vrai si `generatedAt` a plus de 36 heures à l'instant `now`; 36 heures pile ne comptent pas. */
export function isStale(generatedAt: string, now: Date): boolean {
  return now.getTime() - new Date(generatedAt).getTime() > STALE_AFTER_HOURS * HOUR;
}
