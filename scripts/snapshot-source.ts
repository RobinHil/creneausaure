// Choix des données intégrées à la page au build (D002).
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export const SNAPSHOT_FILE = "snapshot.json";
export const DEMO_SNAPSHOT_FILE = "src/data/demo-snapshot.json";

/**
 * snapshot.json s'il existe à la racine, sinon le snapshot de démonstration.
 * Avec `required` (REQUIRE_SNAPSHOT=1 en publication), l'absence de
 * snapshot.json est une erreur: la page ne doit jamais partir avec la démo.
 */
export function snapshotSource(root: string, required: boolean): string {
  const real = resolve(root, SNAPSHOT_FILE);
  if (existsSync(real)) return real;
  if (required) {
    throw new Error(`${SNAPSHOT_FILE} absent alors que REQUIRE_SNAPSHOT=1: lancer bun run fetch`);
  }
  return resolve(root, DEMO_SNAPSHOT_FILE);
}
