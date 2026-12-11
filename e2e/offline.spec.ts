import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { PLAIN_PAGE_ENV } from "./test-secrets.ts";
import { expectDecrypted, unlock } from "./unlock.ts";

// Aucune requête hors de l'origine (#67, D036): toute requête externe est refusée et notée,
// les polices viennent de la page elle-même et la CSP ne signale aucune violation.

interface Watch {
  external: string[];
  errors: string[];
}

async function watch(page: Page, baseURL: string): Promise<Watch> {
  const origin = new URL(baseURL).origin;
  const seen: Watch = { external: [], errors: [] };
  await page.route(
    (url) => url.origin !== origin && url.protocol !== "data:",
    (route) => {
      seen.external.push(route.request().url());
      return route.abort("blockedbyclient");
    },
  );
  page.on("pageerror", (error) => seen.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /Content Security Policy/i.test(message.text())) {
      seen.errors.push(message.text());
    }
  });
  return seen;
}

/** CSP posée par la balise `<meta>` du document affiché. */
function csp(page: Page): Promise<string | null> {
  return page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
}

/** Familles des polices chargées par le document, toutes déclarées par la page. */
function loadedFamilies(page: Page): Promise<string[]> {
  return page.locator("html").evaluate((root) =>
    [...root.ownerDocument.fonts]
      .filter((font) => font.status === "loaded")
      .map((font) => font.family.replaceAll('"', ""))
      .sort(),
  );
}

test("écran de mot de passe puis page déchiffrée sans aucune requête externe", async ({
  page,
  baseURL,
}) => {
  const seen = await watch(page, baseURL!);
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-family",
    /^"Bagel Fat One"/,
  );
  await expect.poll(() => loadedFamilies(page)).toEqual(["Bagel Fat One", "Space Grotesk"]);
  // Ni <base> ni envoi de formulaire (#109): le mot de passe se traite sans quitter la page
  expect(await csp(page)).toContain("base-uri 'none'; form-action 'none'");

  await unlock(page);
  await expectDecrypted(page);
  expect(await csp(page)).toContain("base-uri 'none'; form-action 'none'");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-family",
    /^"Bagel Fat One"/,
  );
  await expect
    .poll(() => loadedFamilies(page))
    .toEqual(["Bagel Fat One", "Space Grotesk", "Space Mono"]);

  expect(seen.external).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test("l'attente statique a ses polices sans requête externe", async ({ page, baseURL }) => {
  const seen = await watch(page, baseURL!);
  // Page déchiffrée dont l'application ne se monte pas: l'attente reste à l'écran.
  const plain = await readFile(process.env[PLAIN_PAGE_ENV]!, "utf8");
  const unmounted = plain.replace('<script type="module"', '<script type="text/plain"');
  await page.route(
    (url) => url.pathname === "/",
    (route) => route.fulfill({ contentType: "text/html", body: unmounted }),
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("status")).toHaveText("Ouverture de l'EDT...");
  await expect.poll(() => loadedFamilies(page)).toContain("Space Grotesk");

  expect(seen.external).toEqual([]);
  expect(seen.errors).toEqual([]);
});
