import { expect, test, type Page } from "@playwright/test";
import { expectDecrypted, unlock } from "./unlock.ts";

// Exigence de docs/SPEC.md: affichage en moins de 2 s sur un mobile milieu de gamme
// en 4G après déchiffrement (#28). Lancé par just perf, hors de just check.

/** Seuil de l'exigence, en ms. */
const BUDGET_MS = 2000;
const RUNS = 5;
const CPU_SLOWDOWN = 4;

/** 4G lente de Lighthouse: 150 ms d'aller-retour, 1,6 Mbit/s descendant, 750 kbit/s montant. */
const NETWORK_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};

/** Ce que la mesure touche dans la page, sans types DOM côté e2e. */
interface PageGlobals {
  Document: { prototype: { write(this: unknown, ...html: string[]): void } };
  document: { querySelector(selector: string): unknown };
  decryptedAt?: number;
}

/**
 * Ouvre la page avec le mot de passe mémorisé et renvoie le temps entre la fin du
 * déchiffrement (StaticCrypt écrit alors la page en clair par document.write) et la
 * première image où la vue jour montre ses cartes.
 */
async function measure(page: Page): Promise<number> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", NETWORK_4G);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await page.addInitScript(() => {
    const page = globalThis as unknown as PageGlobals;
    const write = page.Document.prototype.write;
    page.Document.prototype.write = function (...html) {
      page.decryptedAt ??= performance.now();
      write.apply(this, html);
    };
  });
  await page.goto("/", { waitUntil: "commit" });
  // Vérifiée à chaque image: la valeur rendue est l'heure de l'image qui affiche la vue
  const shown = await page.waitForFunction(
    () => {
      const page = globalThis as unknown as PageGlobals;
      return page.decryptedAt !== undefined &&
        page.document.querySelector("main:not([aria-busy]) button") !== null
        ? performance.now() - page.decryptedAt
        : null;
    },
    null,
    { polling: "raf", timeout: 30_000 },
  );
  const elapsed = (await shown.jsonValue()) as number;
  await cdp.detach();
  return elapsed;
}

test("la vue jour s'affiche en moins de 2 s après le déchiffrement, en 4G avec un processeur ralenti 4x", async ({
  page,
  context,
}) => {
  test.setTimeout(RUNS * 45_000);
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await unlock(page, { remember: true });
  await expectDecrypted(page);
  await page.close();

  const times: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    const next = await context.newPage();
    await next.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    times.push(await measure(next));
    await expect(next.getByRole("heading", { level: 1 })).toHaveText("mercredi 9 décembre");
    await next.close();
  }
  const sorted = times.toSorted((a, b) => a - b);
  const median = sorted[Math.floor(RUNS / 2)];
  const report = `affichage après déchiffrement: médiane ${Math.round(median)} ms (${times
    .map((t) => `${Math.round(t)} ms`)
    .join(", ")}), seuil ${BUDGET_MS} ms`;
  console.log(report);
  test.info().annotations.push({ type: "perf", description: report });
  expect(median, report).toBeLessThan(BUDGET_MS);
});
