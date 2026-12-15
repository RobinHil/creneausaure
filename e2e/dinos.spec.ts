import { expect, test, type Locator, type Page } from "@playwright/test";
import { VIEW_KEY, dayView, expectDecrypted, isWide, settled, unlock } from "./unlock.ts";

// Dinos de la page (src/components/Dinos.tsx): seuls SVG décoratifs hors icônes Lucide (24x24).
const DINOS = 'svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])';
/** Dinos posés à la mesure de leur place (#79). */
const PLACED = ".dino-place > svg";
/** Dino devant le titre du jour, dans l'en-tête de la vue jour (#157). */
const DINO_TITLE = 'svg[data-emplacement="title"]';
const title = (page: Page) => page.getByRole("heading", { level: 1 });

// Exigence transverse de M4: quatre formats, clair et sombre, en vues jour et semaine.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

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

interface Seen {
  /** Espèce: cadre et premier tracé, que l'humeur ne change pas */
  species: string;
  x: number;
  y: number;
  size: number;
}

/** Dinos affichés de la page, opaques, avec leur milieu dans la page (défilement compris). */
function shownDinos(page: Page): Promise<Seen[]> {
  return page.locator(DINOS).evaluateAll((svgs) =>
    svgs.flatMap((svg) => {
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0) return [];
      const win = svg.ownerDocument.defaultView!;
      for (let el: typeof svg | null = svg; el; el = el.parentElement) {
        const style = win.getComputedStyle(el);
        if (style.opacity === "0" || style.visibility === "hidden") return [];
      }
      const first = svg.querySelector("path")?.getAttribute("d") ?? "";
      return [
        {
          species: `${svg.getAttribute("viewBox")} ${first}`,
          x: rect.left + win.scrollX + rect.width / 2,
          y: rect.top + win.scrollY + rect.height / 2,
          size: rect.width,
        },
      ];
    }),
  );
}

/**
 * Ce que chaque dino visible chevauche: texte visible, carte, contrôle (bouton, lien, champ),
 * ou panneau de détail pour un dino hors de lui. Vide si rien.
 */
function overlaps(page: Page): Promise<string[]> {
  return page.locator(DINOS).evaluateAll((svgs) => {
    type Box = { left: number; right: number; top: number; bottom: number };
    const doc = svgs[0]!.ownerDocument;
    const intersects = (a: Box, b: Box) =>
      a.left < b.right - 0.5 &&
      b.left < a.right - 0.5 &&
      a.top < b.bottom - 0.5 &&
      b.top < a.bottom - 0.5;
    type Node = (typeof svgs)[number];
    const shown = (el: Node) => {
      for (let e: Node | null = el; e; e = e.parentElement) {
        const style = doc.defaultView!.getComputedStyle(e);
        if (style.opacity === "0" || style.visibility === "hidden" || style.display === "none")
          return false;
      }
      return true;
    };
    // Partie peinte d'une boîte: ce qu'en laissent les ancêtres qui rognent (texte tronqué,
    // grille de la semaine qui défile).
    const clipped = (rect: Box, owner: Node): Box => {
      const box = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      for (let e: Node | null = owner; e; e = e.parentElement) {
        const style = doc.defaultView!.getComputedStyle(e);
        if (style.overflowX === "visible" && style.overflowY === "visible") continue;
        const clip = e.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          box.left = Math.max(box.left, clip.left);
          box.right = Math.min(box.right, clip.right);
        }
        if (style.overflowY !== "visible") {
          box.top = Math.max(box.top, clip.top);
          box.bottom = Math.min(box.bottom, clip.bottom);
        }
      }
      return box;
    };
    const boxes: { what: string; rect: Box; owner: Node }[] = [];
    const walker = doc.createTreeWalker(doc.body, 4);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (!node.textContent?.trim() || !shown(parent) || parent.closest(".sr-only")) continue;
      if (parent.closest("script, style")) continue;
      const range = doc.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        boxes.push({ what: node.textContent, rect: clipped(rect, parent), owner: parent });
      }
    }
    for (const control of doc.querySelectorAll("button, a[href], input, [role='switch']")) {
      if (shown(control)) {
        boxes.push({
          what: control.outerHTML.slice(0, 60),
          rect: control.getBoundingClientRect(),
          owner: control,
        });
      }
    }
    const sheet = doc.querySelector("dialog[open] > div");
    if (sheet) boxes.push({ what: "détail", rect: sheet.getBoundingClientRect(), owner: sheet });
    // Feuille modale: la page derrière elle est couverte, seule la feuille compte.
    const modal = doc.querySelector("dialog:modal");
    const inScope = (el: Node) => !modal || modal.contains(el);
    return svgs.flatMap((svg) => {
      const rect = clipped(svg.getBoundingClientRect(), svg);
      if (rect.right <= rect.left || !shown(svg) || !inScope(svg)) return [];
      return boxes
        .filter((box) => inScope(box.owner) && !box.owner.contains(svg))
        .filter((box) => intersects(rect, box.rect))
        .map((box) => `${svg.closest("[class]")?.className}: ${box.what}`);
    });
  });
}

/** Aucun dino visible ne reçoit un clic ni ne fait défiler la page sur le côté. */
async function expectHarmless(page: Page) {
  const report = await page.locator(DINOS).evaluateAll((svgs) => {
    const doc = svgs[0]!.ownerDocument;
    const win = doc.defaultView!;
    return {
      catching: svgs.filter((svg) => {
        const rect = svg.getBoundingClientRect();
        if (rect.width === 0) return false;
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        if (x < 0 || y < 0 || x >= win.innerWidth || y >= win.innerHeight) return false;
        const hit = svg.ownerDocument.elementFromPoint(x, y);
        return hit !== null && svg.contains(hit);
      }).length,
      hidden: svgs.every((svg) => svg.closest('[aria-hidden="true"]') !== null),
      focusable: svgs.filter((svg) => {
        (svg as unknown as { focus: () => void }).focus();
        return svg.ownerDocument.activeElement === svg;
      }).length,
      wider: doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
    };
  });
  expect(report).toEqual({ catching: 0, hidden: true, focusable: 0, wider: 0 });
}

/** Chaque dino posé prend 80 % de la hauteur et 60 % de la largeur de sa place, borné, et 12 px au moins. */
function placedSizes(page: Page) {
  return page.locator(PLACED).evaluateAll((svgs) =>
    svgs.map((svg) => {
      const place = svg.parentElement!;
      const style = svg.ownerDocument.defaultView!.getComputedStyle(place);
      const box = place.getBoundingClientRect();
      const width = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height = box.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const max = parseFloat(style.getPropertyValue("--dino-max")) || 140;
      const tall = place.classList.contains("dino-place-full") ? 1 : 0.8;
      // Jamais sous 12 px tant que la place les a (#143), rien en dessous.
      const floor = (side: number) => Math.min(side, 12);
      const expected = Math.min(
        Math.max(tall * height, floor(height)),
        Math.max(0.6 * width, floor(width)),
        max,
      );
      const size = svg.getBoundingClientRect().width;
      return { size, expected: height < 12 || width < 12 ? 0 : expected };
    }),
  );
}

async function expectPlacedToMeasure(page: Page) {
  for (const { size, expected } of await placedSizes(page)) {
    expect(size).toBeCloseTo(expected, 0);
  }
}

/**
 * Toutes les espèces servent dès que l'écran a sept dinos, sans doublon en dessous; deux dinos
 * d'une même espèce restent loin l'un de l'autre, au huitième de la diagonale au moins jusqu'à
 * trente dinos à l'écran, au seizième au-delà, quel que soit le tirage. Avec les dinos des cartes
 * (D050), la semaine à 1440 px en porte une soixantaine: le meilleur placement possible y
 * laisse deux jumeaux à 209 px (recuit simulé sur les positions réelles), et depuis D057 le
 * placement est tiré au hasard parmi ceux qui en gardent 80 %.
 * src/lib/drawDinos.test.ts mesure la répartition sur 200 tirages.
 */
async function expectSpreadDuplicates(page: Page) {
  const seen = await shownDinos(page);
  const kinds = new Set(seen.map((s) => s.species));
  expect(kinds.size).toBe(Math.min(7, seen.length));
  const { width, height } = page.viewportSize()!;
  // Plancher de D049, précisé par D057: au-delà de trente dinos le placement est tiré au hasard
  // parmi ceux qui gardent 80 % du meilleur écart, et les positions approchées en perdent encore
  // (le pire mesuré sur 60 ouvertures à 1440x900 et 1024x768 est un treizième de la diagonale).
  const far = Math.hypot(width, height) / (seen.length > 30 ? 16 : 8);
  for (const [i, a] of seen.entries()) {
    for (const b of seen.slice(i + 1)) {
      if (a.species === b.species) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(far);
    }
  }
}

test("vue jour: dinos décoratifs aux emplacements fixes, le détail en ajoute deux sans rien changer", async ({
  page,
}) => {
  await openAt(page);
  const main = page.getByRole("main");
  for (const name of ["Cyber", "Dev"]) {
    const head = main.getByRole("button", { name: `Afficher seulement ${name}` });
    await expect(head.locator(DINOS)).toHaveCount(1);
  }
  await expect(
    page.getByRole("list", { name: "Créneaux libres communs" }).locator(DINOS),
  ).toHaveCount(2);
  // Dino d'en-tête sous 64rem seulement, et le dino devant le titre du jour (#157).
  await expect(page.locator("header").locator(DINOS)).toHaveCount(isWide(page) ? 1 : 2);
  await expect(page.locator("header").locator(DINO_TITLE)).toHaveCount(1);
  // Places libres de l'axe: Cyber seule de 16:00 à 17:30, sous la pastille de 17:30 - 20:00.
  expect((await shownDinos(page)).filter((d) => d.size >= 36).length).toBeGreaterThanOrEqual(2);
  for (const dino of await page.locator(DINOS).all()) {
    await expect(dino).toHaveAttribute("aria-hidden", "true");
  }
  await expectHarmless(page);
  const drawn = await species(page);

  await page.getByText("Partiel Cryptographie").click();
  const panel = page.getByRole("dialog");
  await expect(panel.locator(DINOS)).toHaveCount(2);
  const withDetail = await species(page);
  expect(withDetail.slice(0, drawn.length)).toEqual(drawn);
});

test("les dinos tirés restent en place quand on change de jour, de semaine ou de vue", async ({
  page,
}) => {
  await openAt(page);
  const heads = page.getByRole("main").getByRole("button", { name: /^Afficher seulement / });
  const header = page.locator("header");
  const before = [await species(header), await species(heads)];
  // Sous 64rem le dino d'en-tête, puis celui qui précède le titre du jour (#157).
  expect(before[0]).toHaveLength(isWide(page) ? 1 : 2);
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
  const dino = page.locator("header").locator('svg[data-emplacement="header"]');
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

test("à partir de 68rem, chaque marge de la vue jour porte un grand dino, effacé panneau ouvert", async ({
  page,
}) => {
  test.skip(!isWide(page), "marges: à partir de 68rem");
  await openAt(page);
  const margins = page.locator(".dino-place-large > svg");
  await expect(margins).toHaveCount(2);
  for (const dino of await margins.all()) {
    const box = (await dino.boundingBox())!;
    // 336 px de marge à 1440 px, moins 24 px de chaque côté: 60 % font plus que le plafond.
    expect(box.width).toBe(160);
  }
  const fade = margins.first().locator("..");
  await page.getByText("Partiel Cryptographie").click();
  await expect(fade).toHaveCSS("opacity", "0");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(fade).toHaveCSS("opacity", "1");
});

test("le détail laisse sa place libre à un dino, sous le panneau ou sous Fermer", async ({
  page,
}) => {
  await openAt(page);
  await page.getByText("Partiel Cryptographie").click();
  const dialog = page.getByRole("dialog");
  if (!isWide(page)) await dialog.getByRole("button", { name: "Déplier le détail" }).click();
  await settled(page);
  const room = dialog.locator(PLACED);
  await expect(room).toBeVisible();
  const dino = (await room.boundingBox())!;
  const close = (await dialog.getByText("Fermer", { exact: true }).boundingBox())!;
  const sheet = (await dialog.locator("> div").boundingBox())!;
  expect(dino.y).toBeGreaterThanOrEqual(close.y + close.height);
  expect(dino.y + dino.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  // À côté de la grille, il se tient sous le panneau, à sa largeur.
  if (isWide(page)) {
    expect(dino.y).toBeGreaterThan(sheet.y + sheet.height);
    expect(dino.x).toBeGreaterThanOrEqual(sheet.x);
    expect(dino.x + dino.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  }
  expect(await overlaps(page)).toEqual([]);
  await expectHarmless(page);
});

test("humeurs: contente sur les créneaux libres et leurs places, triste dans le détail (#143)", async ({
  page,
}) => {
  await openAt(page);
  const humeurs = (area: Locator) =>
    area.evaluateAll((svgs) =>
      svgs.map((svg) => ({
        humeur: svg.getAttribute("data-humeur"),
        size: svg.getBoundingClientRect().width,
      })),
    );
  const pills = await humeurs(
    page.getByRole("list", { name: "Créneaux libres communs" }).locator("svg"),
  );
  expect(pills.length).toBeGreaterThan(0);
  const places = await humeurs(page.locator(".dino-place:not(.dino-place-full) > svg"));
  expect(places.length).toBeGreaterThan(0);
  // Toute pastille de la démonstration a la place d'un dino, d'au moins 12 px (#143).
  for (const { humeur, size } of [...pills, ...places.filter((place) => place.size > 0)]) {
    expect(humeur).toBe("content");
    expect(size).toBeGreaterThanOrEqual(12);
  }

  await page.getByText("Partiel Cryptographie").click();
  const dialog = page.getByRole("dialog");
  if (!isWide(page)) await dialog.getByRole("button", { name: "Déplier le détail" }).click();
  await settled(page);
  // Pastille de classe et place sous Fermer ou sous le panneau.
  const inPanel = await humeurs(page.locator("dialog[open] svg[data-humeur]"));
  expect(inPanel.length).toBeGreaterThanOrEqual(2);
  for (const { humeur, size } of inPanel) {
    expect(humeur).toBe("triste");
    expect(size).toBeGreaterThanOrEqual(12);
  }
});

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}: les dinos tiennent dans leur place sans gêner, en vues jour et semaine, détail et jour vide compris`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.addInitScript(([key]) => localStorage.setItem(key!, "day"), [VIEW_KEY]);
      await openAt(page);
      await settled(page);

      const check = async (what: string) => {
        expect(await overlaps(page), what).toEqual([]);
        await expectHarmless(page);
        await expectPlacedToMeasure(page);
        await expectSpreadDuplicates(page);
      };
      await check("vue jour");
      await page.getByRole("button", { name: "Afficher seulement Cyber" }).click();
      await settled(page);
      await check("vue jour, cyber seul");
      await page.getByRole("button", { name: "Afficher seulement Cyber" }).click();
      await settled(page);
      // Mobile en paysage: la page défile; le bas de l'axe garde ses dinos.
      await page.mouse.wheel(0, 2000);
      await check("vue jour, bas de page");
      await page.mouse.wheel(0, -2000);

      await page.getByText("Partiel Cryptographie").click();
      await settled(page);
      await check("détail");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page
        .getByRole("group", { name: "Vue" })
        .getByRole("button", { name: "Semaine" })
        .click();
      await settled(page);
      await check("vue semaine");
      // Filtre de classe (D048): la colonne seule garde ses dinos sur toute sa largeur.
      await page.getByRole("button", { name: "Afficher seulement Dev" }).first().click();
      await settled(page);
      await check("vue semaine, dev seul");
      await page.getByRole("button", { name: "Afficher seulement Dev" }).first().click();
      await settled(page);

      // Dimanche 13 décembre, en vue jour: le grand dino de l'état vide.
      await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Jour" }).click();
      for (const day of ["jeudi 10", "vendredi 11", "samedi 12", "dimanche 13"]) {
        await page.getByRole("button", { name: "Jour suivant" }).click();
        await expect(title(page)).toHaveText(`${day} décembre`);
      }
      await settled(page);
      await expect(page.getByText("Rien aujourd'hui.")).toBeVisible();
      await check("jour vide");
    });
  }
}

test("au redimensionnement, les dinos suivent leur place sans animation", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
  await openAt(page);
  await settled(page);
  for (const viewport of [formats.moyen, formats["mobile portrait"], formats.large]) {
    await page.setViewportSize(viewport);
    // En une seule évaluation: la vue par défaut change à 64rem et la page se rend à nouveau.
    const animated = await page
      .locator("html")
      .evaluate(
        (root, selector) =>
          [...root.querySelectorAll(selector)].filter((svg) => svg.getAnimations().length > 0)
            .length,
        PLACED,
      );
    expect(animated).toBe(0);
    await settled(page);
    await expectPlacedToMeasure(page);
    expect(await overlaps(page)).toEqual([]);
  }
});

/** Sens de chaque dino de la zone, dans l'ordre de la page: -1 s'il est retourné, 1 sinon. */
function facings(area: Page | Locator): Promise<number[]> {
  return area
    .locator(DINOS)
    .evaluateAll((svgs) =>
      svgs.map((svg) =>
        svg.ownerDocument.defaultView!.getComputedStyle(svg).scale === "-1 1" ? -1 : 1,
      ),
    );
}

test("chaque dino regarde à gauche ou à droite, sans changer de taille ni de place (D050)", async ({
  page,
}) => {
  await openAt(page);
  const sides = await facings(page);
  expect(sides.length).toBeGreaterThan(4);
  // Le miroir est un scale-x(-1) du SVG seul: la boîte reste celle de la place.
  const boxes = await page.locator(DINOS).evaluateAll((svgs) =>
    svgs.map((svg) => {
      const { x, y, width, height } = svg.getBoundingClientRect();
      return { x, y, width, height, hidden: svg.getAttribute("aria-hidden") };
    }),
  );
  expect(boxes.every((box) => box.hidden === "true")).toBe(true);
  await page.locator(DINOS).evaluateAll((svgs) => {
    for (const svg of svgs) svg.setAttribute("style", "scale: 1 1");
  });
  const upright = await page.locator(DINOS).evaluateAll((svgs) =>
    svgs.map((svg) => {
      const { x, y, width, height } = svg.getBoundingClientRect();
      return { x, y, width, height, hidden: svg.getAttribute("aria-hidden") };
    }),
  );
  expect(upright).toEqual(boxes);
});

test("le sens des dinos est tiré à chaque ouverture et suit chaque emplacement", async ({
  page,
}) => {
  await openAt(page);
  const first = await facings(page);
  // Plusieurs ouvertures: les sens changent, et les deux côtés servent.
  const seen = new Set([first.join()]);
  const sides = new Set(first);
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await unlock(page);
    await expectDecrypted(page);
    const next = await facings(page);
    seen.add(next.join());
    for (const side of next) sides.add(side);
  }
  expect(sides).toEqual(new Set([-1, 1]));
  expect(seen.size).toBeGreaterThan(1);
});

test("les dinos d'emplacement fixe gardent leur sens au changement de jour, de vue et de taille", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
  await openAt(page);
  const heads = page.getByRole("main").getByRole("button", { name: /^Afficher seulement / });
  const before = await facings(heads);
  expect(before).toHaveLength(2);
  await page.getByRole("button", { name: "Jour suivant" }).click();
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Semaine" }).click();
  await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: "Jour" }).click();
  for (const viewport of [formats.moyen, formats["mobile portrait"], formats.large]) {
    await page.setViewportSize(viewport);
    await settled(page);
    expect(await facings(heads)).toEqual(before);
  }
  // Le dino d'en-tête, démonté au-delà de 64rem puis remonté, reprend son sens, comme celui qui
  // précède le titre du jour (#157).
  await page.setViewportSize(formats["mobile portrait"]);
  await settled(page);
  const header = await facings(page.locator("header"));
  expect(header).toHaveLength(2);
  await page.setViewportSize(formats.large);
  await settled(page);
  await page.setViewportSize(formats["mobile portrait"]);
  await settled(page);
  expect(await facings(page.locator("header"))).toEqual(header);
});

/** Cartes de cours de la page, et celles qui portent un dino triste (D050). */
function cardDinos(page: Page) {
  return page.locator("main ol > li > button").evaluateAll((cards) => {
    const withDino = cards.filter((card) => card.querySelector("[data-dino] svg") !== null);
    return {
      cards: cards.length,
      sizes: withDino.map(
        (card) => card.querySelector("[data-dino]")!.getBoundingClientRect().width,
      ),
      without: cards
        .filter((card) => card.querySelector("[data-dino] svg") === null)
        .map((card) => {
          const box = card.getBoundingClientRect();
          return `${card.getAttribute("aria-label")} ${Math.round(box.width)}x${Math.round(box.height)}`;
        }),
    };
  });
}

for (const [format, viewport, view, days] of [
  ["mobile portrait", formats["mobile portrait"], "Jour", 6],
  ["large", formats.large, "Semaine", 1],
] as const) {
  test(`${format}: au moins 80 % des cartes de la démonstration portent un dino triste, d'au moins 12 px`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);
    await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: view }).click();
    await settled(page);
    let cards = 0;
    const sizes: number[] = [];
    const without: string[] = [];
    // Vue jour: du lundi au samedi de la semaine ouverte; vue semaine: la semaine entière.
    for (let day = 0; day < days; day++) {
      if (view === "Jour") {
        await page
          .getByRole("button", { name: day === 0 ? "Jour précédent" : "Jour suivant" })
          .click();
        if (day === 0) await page.getByRole("button", { name: "Jour précédent" }).click();
        await settled(page);
      }
      const seen = await cardDinos(page);
      cards += seen.cards;
      sizes.push(...seen.sizes);
      without.push(...seen.without);
      expect(await overlaps(page)).toEqual([]);
      await expectHarmless(page);
    }
    expect(cards).toBeGreaterThan(0);
    expect(sizes.length / cards, `sans dino: ${without.join(" | ")}`).toBeGreaterThanOrEqual(0.8);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(12);
  });
}

/** Espèce et sens de chaque dino monté, par clé d'emplacement (data-emplacement). */
function bySlot(page: Page): Promise<Record<string, string>> {
  return page
    .locator(`${DINOS}[data-emplacement]`)
    .evaluateAll((svgs) =>
      Object.fromEntries(
        svgs.map((svg) => [
          svg.getAttribute("data-emplacement")!,
          `${svg.getAttribute("data-espece")} ${svg.getAttribute("data-sens")}`,
        ]),
      ),
    );
}

/** Aucun emplacement vu plusieurs fois n'a changé d'espèce ni de sens entre deux relevés. */
function expectStable(seen: Record<string, string>[]) {
  const first = new Map<string, string>();
  for (const [step, slots] of seen.entries()) {
    for (const [slot, look] of Object.entries(slots)) {
      expect(`${step} ${slot} ${look}`).toBe(`${step} ${slot} ${first.get(slot) ?? look}`);
      first.set(slot, look);
    }
  }
}

for (const [format, viewport] of [
  ["large", formats.large],
  ["moyen", formats.moyen],
] as const) {
  for (const view of ["Semaine", "Jour"] as const) {
    test(`${format}, vue ${view.toLowerCase()}: ouvrir, changer et fermer le détail garde l'espèce et le sens de chaque dino (#161)`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
      await page.setViewportSize(viewport);
      await openAt(page);
      await page.getByRole("group", { name: "Vue" }).getByRole("button", { name: view }).click();
      await settled(page);
      const cards = page.locator("main ol > li > button");
      const seen = [await bySlot(page)];
      expect(Object.keys(seen[0]!).length).toBeGreaterThan(10);
      for (const card of [0, 3, 6]) {
        await cards.nth(card).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await settled(page);
        seen.push(await bySlot(page));
      }
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await settled(page);
      seen.push(await bySlot(page));
      expectStable(seen);
      // Le relevé final retrouve ceux du départ, sans emplacement perdu en route.
      expect(seen.at(-1)).toEqual(seen[0]);
    });
  }
}

test("mobile: ouvrir, déplier, replier et fermer la feuille garde l'espèce et le sens de chaque dino (#161)", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
  await page.setViewportSize(formats["mobile portrait"]);
  await openAt(page);
  const seen = [await bySlot(page)];
  await page.getByText("Partiel Cryptographie").click();
  const dialog = page.getByRole("dialog");
  await settled(page);
  seen.push(await bySlot(page));
  await dialog.getByRole("button", { name: "Déplier le détail" }).click();
  await settled(page);
  seen.push(await bySlot(page));
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await settled(page);
  seen.push(await bySlot(page));
  expectStable(seen);
  expect(seen.at(-1)).toEqual(seen[0]);
});

interface Around {
  /** Dinos de la bande posés par `dinoSpots` (hors pastille), avec leur boîte et leur espèce */
  spots: {
    espece: string;
    sens: string;
    humeur: string;
    top: number;
    bottom: number;
    left: number;
    right: number;
    size: number;
  }[];
  /** Boîte de la pastille d'horaires de la bande */
  pill: { top: number; bottom: number; left: number; right: number };
}

/** Dinos de places libres dont le milieu tombe dans la bande, de haut en bas, et sa pastille. */
function around(band: Locator): Promise<Around> {
  return band.evaluate((li) => {
    const rect = li.getBoundingClientRect();
    const label = li.querySelector("span.rounded-full")!.getBoundingClientRect();
    const spots = [...li.ownerDocument.querySelectorAll('svg[data-emplacement^="spot:"]')]
      .flatMap((svg) => {
        const box = svg.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        if (box.width === 0 || middle < rect.left || middle > rect.right) return [];
        const center = box.top + box.height / 2;
        if (center < rect.top || center > rect.bottom) return [];
        return [
          {
            espece: svg.getAttribute("data-espece")!,
            sens: svg.getAttribute("data-sens")!,
            humeur: svg.getAttribute("data-humeur")!,
            top: box.top,
            bottom: box.bottom,
            left: box.left,
            right: box.right,
            size: box.width,
          },
        ];
      })
      .sort((a, b) => a.top - b.top || a.left - b.left);
    return {
      spots,
      pill: { top: label.top, bottom: label.bottom, left: label.left, right: label.right },
    };
  });
}

for (const [format, viewport] of Object.entries(formats)) {
  test(`${format}: une grande bande libre porte deux dinos contents d'espèces différentes, de part et d'autre de son horaire (#153, #177)`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(([key]) => localStorage.setItem(key!, "day"), [VIEW_KEY]);
    await openAt(page);
    await settled(page);
    // Vendredi 11 décembre: le créneau du milieu de la matinée, entre l'ouverture et la fin de
    // journée (les deux seules à s'estomper), est la grande bande de la démonstration.
    for (const day of ["jeudi 10", "vendredi 11"]) {
      await page.getByRole("button", { name: "Jour suivant" }).click();
      await expect(title(page)).toHaveText(`${day} décembre`);
    }
    await settled(page);
    const band = page
      .getByRole("list", { name: "Créneaux libres communs" })
      .getByRole("listitem")
      .nth(1);
    await band.scrollIntoViewIfNeeded();
    const { spots, pill } = await around(band);
    expect(spots).toHaveLength(2);
    const [first, second] = spots as [(typeof spots)[number], (typeof spots)[number]];
    expect(first.espece).not.toBe(second.espece);
    // Au-dessus et en dessous de l'horaire, ou à gauche et à droite de sa pastille quand les
    // dinos y sont plus grands (#177): aucun ne touche l'étiquette.
    const stacked = first.bottom <= pill.top && second.top >= pill.bottom;
    const beside = first.right <= pill.left && second.left >= pill.right;
    expect(stacked || beside, "de part et d'autre de l'horaire").toBe(true);
    // Chacun est content, regarde d'un côté, et tient dans sa place (expectPlacedToMeasure).
    for (const spot of spots) {
      expect(spot.size).toBeGreaterThanOrEqual(12);
      expect(spot.humeur).toBe("content");
      expect(["gauche", "droite"]).toContain(spot.sens);
    }
    await expectHarmless(page);
    await expectPlacedToMeasure(page);
  });
}
