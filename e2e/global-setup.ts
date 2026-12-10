import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encryptPage, PAGE_FILE } from "../scripts/encrypt.ts";
import { DEMO_SNAPSHOT_FILE } from "../scripts/snapshot-source.ts";
import { PLAIN_PAGE_ENV, TEST_ENV } from "./test-secrets.ts";

// Les e2e visent la page chiffrée, comme en publication. La copie en clair sert
// à rechiffrer la même page pendant les tests.
export default async function globalSetup() {
  await assertDemoPage();
  const dir = await mkdtemp(join(tmpdir(), "creneausaure-e2e-"));
  const plain = join(dir, "index.html");
  await copyFile(PAGE_FILE, plain);
  await encryptPage(PAGE_FILE, TEST_ENV);
  process.env[PLAIN_PAGE_ENV] = plain;
  return () => rm(dir, { recursive: true, force: true });
}

// Les tests attendent la démonstration et son horloge figée (D024): une page
// compilée avec snapshot.json donnerait d'autres résultats selon la machine.
async function assertDemoPage() {
  const page = await readFile(PAGE_FILE, "utf8").catch(() => "");
  const { generatedAt } = JSON.parse(await readFile(DEMO_SNAPSHOT_FILE, "utf8")) as {
    generatedAt: string;
  };
  if (!page.includes(generatedAt)) {
    throw new Error(`${PAGE_FILE} n'est pas la démonstration en clair: lancer bun run build:demo`);
  }
}
