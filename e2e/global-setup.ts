import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encryptPage, PAGE_FILE } from "../scripts/encrypt.ts";
import { PLAIN_PAGE_ENV, TEST_ENV } from "./test-secrets.ts";

// Les e2e visent la page chiffrée, comme en publication. La copie en clair sert
// à rechiffrer la même page pendant les tests.
export default async function globalSetup() {
  const dir = await mkdtemp(join(tmpdir(), "creneausaure-e2e-"));
  const plain = join(dir, "index.html");
  await copyFile(PAGE_FILE, plain);
  await encryptPage(PAGE_FILE, TEST_ENV);
  process.env[PLAIN_PAGE_ENV] = plain;
  return () => rm(dir, { recursive: true, force: true });
}
