// Choix des données intégrées à la page au build (D002, D024).
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const SNAPSHOT_FILE = "snapshot.json";
export const DEMO_SNAPSHOT_FILE = "src/data/demo-snapshot.json";

export interface SnapshotOptions {
  /** REQUIRE_SNAPSHOT=1 en publication: la page ne doit jamais partir avec la démo. */
  required: boolean;
  /** DEMO_SNAPSHOT=1 pour les e2e: la démo même si snapshot.json existe. */
  demo: boolean;
}

/** Options lues dans les variables de build; seule la valeur "1" les active. */
export function snapshotOptions(env: Record<string, string | undefined>): SnapshotOptions {
  return { required: env.REQUIRE_SNAPSHOT === "1", demo: env.DEMO_SNAPSHOT === "1" };
}

/** snapshot.json s'il existe à la racine, sinon le snapshot de démonstration. */
export function snapshotSource(root: string, { required, demo }: SnapshotOptions): string {
  if (demo && required) {
    throw new Error("DEMO_SNAPSHOT=1 et REQUIRE_SNAPSHOT=1 sont incompatibles");
  }
  const real = resolve(root, SNAPSHOT_FILE);
  if (!demo && existsSync(real)) return real;
  if (required) {
    throw new Error(`${SNAPSHOT_FILE} absent alors que REQUIRE_SNAPSHOT=1: lancer bun run fetch`);
  }
  return resolve(root, DEMO_SNAPSHOT_FILE);
}
