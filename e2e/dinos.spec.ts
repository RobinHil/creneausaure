import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, unlock } from "./unlock.ts";

// Dinos de la page (src/components/Dinos.tsx): seuls SVG décoratifs hors icônes Lucide (24x24).
const DINOS = 'svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])';
const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function openAt(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
}

/** Dessin de chaque dino de la zone, sans ses identifiants de clipPath, dans l'ordre de la page. */
function species(area: Page | Locator): Promise<string[]> {
  return area
    .locator(DINOS)
    .evaluateAll((svgs) =>
      svgs.map((svg) => svg.innerHTML.replace(/ (id|clip-path)="[^"]*"/g, "")),
    );
}

test("vue jour: un dino par emplacement, tous différents et décoratifs", async ({ page }) => {
  await openAt(page);
  const main = page.getByRole("main");
  // En-tête (sous 64rem), têtes Cyber et Dev, deux pastilles libres, marqueur de l'heure.
  await expect(page.locator(DINOS)).toHaveCount(isWide(page) ? 5 : 6);
  for (const name of ["Cyber", "Dev"]) {
    const head = main.getByRole("button", { name: `Afficher seulement ${name}` });
    await expect(head.locator(DINOS)).toHaveCount(1);
  }
  await expect(
    page.getByRole("list", { name: "Créneaux libres communs" }).locator(DINOS),
  ).toHaveCount(2);
  const drawn = await species(page);
  expect(new Set(drawn).size).toBe(drawn.length);
  // Aucun n'est annoncé: chacun est aria-hidden ou dans un parent qui l'est.
  for (const dino of await page.locator(DINOS).all()) {
    await expect(dino).toHaveAttribute("aria-hidden", "true");
  }

  await page.getByText("Partiel Cryptographie").click();
  const panel = page.getByRole("dialog");
  await expect(panel.locator(DINOS)).toHaveCount(1);
  const withDetail = await species(page);
  expect(withDetail.slice(0, drawn.length)).toEqual(drawn);
  expect(new Set(withDetail).size).toBe(withDetail.length);
});

test("vue jour: aucun dino sur une carte, une heure ou un texte", async ({ page }) => {
  await openAt(page);
  const overlaps = await page.locator(DINOS).evaluateAll((svgs) => {
    type Box = { left: number; right: number; top: number; bottom: number };
    const doc = svgs[0]!.ownerDocument;
    const intersects = (a: Box, b: Box) =>
      a.left < b.right - 0.5 &&
      b.left < a.right - 0.5 &&
      a.top < b.bottom - 0.5 &&
      b.top < a.bottom - 0.5;
    // Textes visibles (hors sr-only et heures masquées) et cartes de cours.
    const boxes: { what: string; rect: Box }[] = [];
    const walker = doc.createTreeWalker(doc.body, 4);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      const style = doc.defaultView!.getComputedStyle(parent);
      if (!node.textContent?.trim() || style.visibility === "hidden") continue;
      if (parent.closest(".sr-only")) continue;
      const range = doc.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) boxes.push({ what: node.textContent, rect });
    }
    for (const card of doc.querySelectorAll("main li button")) {
      boxes.push({ what: "carte", rect: card.getBoundingClientRect() });
    }
    return svgs.flatMap((svg) => {
      const rect = svg.getBoundingClientRect();
      return boxes.filter((box) => intersects(rect, box.rect)).map((box) => box.what);
    });
  });
  expect(overlaps).toEqual([]);
});

test("les dinos tirés restent en place quand on change de jour, de semaine ou de vue", async ({
  page,
}) => {
  await openAt(page);
  const heads = page.getByRole("main").getByRole("button", { name: /^Afficher seulement / });
  const header = page.locator("header");
  const before = [await species(header), await species(heads)];
  expect(before[0]).toHaveLength(isWide(page) ? 0 : 1);
  expect(before[1]).toHaveLength(2);

  await page.getByRole("button", { name: "Jour suivant" }).click();
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  await page.getByRole("group", { name: "Semaine" }).getByRole("button").last().click();
  await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Semaine" }).click();
  await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Jour" }).click();
  await page.getByRole("group", { name: "Semaine" }).getByRole("button").nth(1).click();
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  // Retour au jour d'ouverture: l'humeur du dino d'en-tête suit le jour, pas le tirage.
  await page.getByRole("button", { name: "Jour précédent" }).click();
  await expect(title(page)).toHaveText("mercredi 9 décembre");

  expect([await species(header), await species(heads)]).toEqual(before);
});

test("le dino d'en-tête change d'humeur avec le jour, sans animation", async ({ page }) => {
  test.skip(isWide(page), "dino d'en-tête: sous 64rem seulement");
  await openAt(page);
  const dino = page.locator("header").locator(DINOS);
  // Mercredi 9 (Partiel Cryptographie), puis vendredi 11 (cours sans examen).
  const worried = await dino.innerHTML();
  await page.getByRole("button", { name: "Jour suivant" }).click();
  await page.getByRole("button", { name: "Jour suivant" }).click();
  await expect(title(page)).toHaveText("vendredi 11 décembre");
  expect(await dino.innerHTML()).not.toBe(worried);
  const animations = await page
    .locator("header")
    .evaluate((header) => header.getAnimations({ subtree: true }).length);
  expect(animations).toBe(0);
});

test("le fond de page porte la trame de points de 1.5 px tous les 22 px", async ({ page }) => {
  await openAt(page);
  const background = await page.getByRole("main").evaluate((main) => {
    const style = main.ownerDocument.defaultView!.getComputedStyle(main.parentElement!);
    return { backgroundImage: style.backgroundImage, backgroundSize: style.backgroundSize };
  });
  expect(background.backgroundImage).toMatch(/radial-gradient\(.*1\.5px/);
  expect(background.backgroundSize).toBe("22px 22px");
});
