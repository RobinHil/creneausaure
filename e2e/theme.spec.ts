import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, unlock } from "./unlock.ts";

// Tokens de docs/DESIGN.md attendus en thème sombre.
const ENCRE = "rgb(23, 19, 26)";
const CREME = "rgb(255, 246, 229)";
const NUIT = "rgb(10, 12, 38)";
const SURFACE = "rgb(21, 24, 66)";
const DINOS = 'svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])';

const course = (page: Page, name: string) =>
  page.getByRole("button").filter({ has: page.getByText(name, { exact: true }) });

/** Couleur de theme-color retenue par le navigateur pour le thème courant. */
const themeColor = (page: Page) =>
  page.locator('meta[name="theme-color"]').evaluateAll((metas) =>
    metas
      .filter((meta) => {
        const media = meta.getAttribute("media");
        return !media || meta.ownerDocument.defaultView!.matchMedia(media).matches;
      })
      .map((meta) => meta.getAttribute("content")),
  );

/**
 * Contrastes de la page sur le premier fond opaque: textes visibles sous 4.5:1, contrôles
 * dont ni le contour ni le fond ne se détachent à 3:1 de ce qui les entoure, anneau de
 * focus sous 3:1. Contour, fond et anneau sont composés à l'opacité du contrôle; le
 * texte des cours estompés est vérifié à part (now.spec.ts). Rend aussi ce qui a été
 * mesuré, pour qu'une page vide ou illisible par le test ne passe pas pour conforme.
 */
const contrasts = async (page: Page) => {
  // Une touche avant la mesure: le focus posé ensuite par script est un focus clavier.
  // Sans transition, l'anneau se lit à sa couleur finale.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Tab");
  return page.locator("body *").evaluateAll((elements) => {
    type Element = (typeof elements)[number];
    // tsconfig des e2e sans DOM: on passe par le document des éléments.
    const doc = elements[0]!.ownerDocument;
    const style = (element: Element) => doc.defaultView!.getComputedStyle(element);
    const weak: string[] = [];
    const controls: string[] = [];
    let texts = 0;
    let focused = 0;
    // Couleur CSS quelconque (rgb, oklab, color-mix) ramenée en sRGB par un canevas.
    const context = doc.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgb = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000";
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const luminance = (color: number[]) => {
      const [r, g, b] = color.slice(0, 3).map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (one: number[], other: number[]) => {
      const [high, dim] = [luminance(one), luminance(other)].sort((a, b) => b - a);
      return (high! + 0.05) / (dim! + 0.05);
    };
    const opaque = (color: number[]) => color[3]! > 0.5;
    const background = (element: Element | null): number[] => {
      for (; element; element = element.parentElement) {
        const color = rgb(style(element).backgroundColor);
        if (opaque(color)) return color;
      }
      return [255, 255, 255, 1];
    };
    // Couleur composée sur le fond à l'opacité cumulée de l'élément et de ses parents.
    const faded = (color: number[], under: number[], element: Element) => {
      let alpha = color[3]!;
      for (let node: Element | null = element; node; node = node.parentElement) {
        alpha *= Number(style(node).opacity);
      }
      return color.slice(0, 3).map((v, i) => alpha * v + (1 - alpha) * under[i]!);
    };
    const label = (element: Element) =>
      element.getAttribute("aria-label") ??
      ((element as unknown as { labels?: Element[] }).labels?.[0] ?? element)
        .textContent!.trim()
        .slice(0, 40);

    for (const element of elements) {
      if (!element.checkVisibility()) continue;
      const css = style(element);
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === 3 && node.textContent!.trim())
        .map((node) => node.textContent!.trim())
        .join(" ");
      if (text) {
        texts++;
        const value = ratio(rgb(css.color), background(element));
        if (value < 4.5) weak.push(`texte ${text} (${value.toFixed(2)}:1)`);
      }
      if (!element.matches("button, input, select, a[href]")) continue;
      controls.push(label(element));
      const around = background(element.parentElement);
      // Segment d'une pastille (vue, semaine): le contour est celui du groupe.
      const box = element.parentElement!.matches('[role="group"]')
        ? element.parentElement!
        : element;
      const boxCss = style(box);
      const boxAround = background(box.parentElement);
      // Case à cocher native, cochée: le navigateur la remplit de accent-color.
      const own = rgb(
        element.matches('input[type="checkbox"]') ? boxCss.accentColor : boxCss.backgroundColor,
      );
      const border =
        boxCss.borderTopStyle !== "none" && parseFloat(boxCss.borderTopWidth) > 0
          ? ratio(faded(rgb(boxCss.borderTopColor), boxAround, box), boxAround)
          : 0;
      const fill = opaque(own) ? ratio(faded(own, boxAround, box), boxAround) : 0;
      if (Math.max(border, fill) < 3) {
        weak.push(`contrôle ${label(element)} (${Math.max(border, fill).toFixed(2)}:1)`);
      }
      (element as unknown as { focus(): void }).focus();
      if (doc.activeElement !== element) continue;
      focused++;
      const ring = style(element);
      const value = ratio(faded(rgb(ring.outlineColor), around, element), around);
      if (
        !element.matches(":focus-visible") ||
        ring.outlineStyle === "none" ||
        parseFloat(ring.outlineWidth) === 0 ||
        value < 3
      ) {
        weak.push(`focus ${label(element)} (${value.toFixed(2)}:1)`);
      }
    }
    return { weak, texts, controls, focused };
  });
};

/** Aucun contraste faible, sur une page où textes, contrôles et anneaux ont été mesurés. */
async function expectReadable(page: Page, controls: string[] = []) {
  const measured = await contrasts(page);
  expect(measured.weak).toEqual([]);
  expect(measured.texts).toBeGreaterThan(0);
  expect(measured.controls.length).toBeGreaterThan(0);
  expect(measured.focused).toBeGreaterThan(0);
  expect(measured.controls).toEqual(expect.arrayContaining(controls));
}

for (const [scheme, fond] of [
  ["light", "#fff6e5"],
  ["dark", "#0a0c26"],
] as const) {
  test(`theme-color et color-scheme suivent le thème ${scheme === "light" ? "clair" : "sombre"}, avant et après le mot de passe`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(await themeColor(page)).toEqual([fond]);
    // Thème Système par défaut (D030); barres de défilement et contrôles natifs suivent aussi.
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    await expect(page.locator("html")).toHaveCSS(
      "color-scheme",
      scheme === "light" ? "light only" : "dark",
    );
    await unlock(page);
    await expectDecrypted(page);
    expect(await themeColor(page)).toEqual([fond]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    await expect(page.locator("html")).toHaveCSS(
      "color-scheme",
      scheme === "light" ? "light only" : "dark",
    );
  });
}

test("en thème clair, la vue jour garde textes, contrôles et anneaux lisibles, cours terminés compris", async ({
  page,
}) => {
  // 13:00: Réseaux avancés et le partiel sont terminés; anneau et contour tireté restent pleins.
  await page.clock.setFixedTime(new Date("2026-12-09T13:00:00+01:00"));
  await page.emulateMedia({ colorScheme: "light" });
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
  await expectReadable(page, [
    "Jour précédent",
    "Cyber, Réseaux avancés, 08:00 - 10:00, KB-604",
    "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4",
  ]);
});

test("en thème sombre, la vue jour prend les tokens sombres et les dinos gardent leur contour", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await page.emulateMedia({ colorScheme: "dark" });
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);

  await expect(page.locator("#root > div")).toHaveCSS("background-color", NUIT);
  await expect(page.locator("#root > div")).toHaveCSS("color", CREME);
  await expect(page.locator("header").first()).toHaveCSS("background-color", SURFACE);
  await expect(course(page, "Sécurité système")).toHaveCSS("background-color", "rgb(83, 38, 217)");
  await expect(course(page, "Projet web")).toHaveCSS("background-color", "rgb(167, 62, 9)");

  const strokes = await page
    .locator(`${DINOS} [stroke]`)
    .evaluateAll((shapes) =>
      shapes.map((shape) => shape.ownerDocument.defaultView!.getComputedStyle(shape).stroke),
    );
  expect(strokes).toContain(ENCRE);
  expect(strokes).not.toContain(CREME);

  await expectReadable(page, ["Jour précédent", "Jour suivant"]);
  await course(page, "Projet web").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectReadable(page, ["Fermer"]);
});

for (const scheme of ["light", "dark"] as const) {
  test(`en thème ${scheme === "light" ? "clair" : "sombre"}, l'écran de mot de passe garde ses textes et contrôles lisibles, erreur comprise`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await unlock(page, { password: "pas le bon mot de passe" });
    await expect(page.getByRole("alert")).toBeVisible();
    await expectReadable(page, ["Mot de passe", "Se souvenir de moi", "Entrer"]);
  });
}

// Thème (#72, D030) choisi dans le menu Réglages (#126): Système par défaut, Clair ou Sombre mémorisé.
const THEME_KEY = "creneausaure.theme";
const settingsButton = (page: Page) => page.getByRole("button", { name: "Réglages" });
const settingsMenu = (page: Page) => page.getByRole("dialog", { name: "Réglages" });

/** Thème coché dans le menu, lu menu fermé comme ouvert. */
const checkedTheme = (page: Page) =>
  page.locator('input[type="radio"]:checked').evaluate((radio) => radio.getAttribute("value"));
const html = (page: Page) => page.locator("html");

/** Dans le menu ouvert, choisit `label` d'un tap au bout de sa ligne, loin du rond. */
async function chooseTheme(page: Page, label: "Clair" | "Sombre" | "Système") {
  const row = page.locator("label").filter({ has: page.getByRole("radio", { name: label }) });
  const box = (await row.boundingBox())!;
  await row.click({ position: { x: box.width - 4, y: 4 } });
  await expect(page.getByRole("radio", { name: label })).toBeChecked();
}

test("Système suit le thème du système pendant que la page est ouverte", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await unlock(page);
  await expectDecrypted(page);
  expect(await checkedTheme(page)).toBe("system");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#root > div")).toHaveCSS("background-color", NUIT);
  expect(await themeColor(page)).toEqual(["#0a0c26"]);
});

test("Clair ou Sombre s'applique aussitôt partout, sans transition, et reste mémorisé", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await unlock(page, { remember: true });
  await expectDecrypted(page);

  await settingsButton(page).click();
  // Aucune couleur ne glisse en retard sur le reste: pas de transition lancée par le
  // changement, relevée dans la même tâche que le choix.
  const running = await page.getByRole("radio", { name: "Sombre" }).evaluate((radio) => {
    (radio as unknown as { click(): void }).click();
    return radio.ownerDocument
      .getAnimations()
      .map((animation: object) => animation.constructor.name);
  });
  expect(running).not.toContain("CSSTransition");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("header").first()).toHaveCSS("background-color", SURFACE);
  expect(await themeColor(page)).toEqual(["#0a0c26"]);
  expect(await checkedTheme(page)).toBe("dark");
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("dark");

  // Un choix fixe ne suit pas le système.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");

  await chooseTheme(page, "Clair");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  expect(await themeColor(page)).toEqual(["#fff6e5"]);

  await page.getByRole("radio", { name: "Système" }).check();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  expect(await themeColor(page)).toEqual(["#0a0c26"]);

  // Rouverte avec le mot de passe mémorisé, la page garde le choix.
  await page.getByRole("radio", { name: "Clair" }).check();
  const next = await context.newPage();
  await next.emulateMedia({ colorScheme: "dark" });
  await next.goto("/");
  await expectDecrypted(next);
  await expect(html(next)).toHaveAttribute("data-theme", "light");
  expect(await checkedTheme(next)).toBe("light");
});

test("un thème mémorisé est posé avant la première peinture de la page déchiffrée", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  // Juste après l'écriture de la page déchiffrée, avant que le navigateur ne la peigne:
  // l'attente statique (D011) doit déjà être en thème sombre. Script en texte: les e2e
  // sont compilés sans les types du DOM.
  await page.addInitScript({
    content: `
      localStorage.setItem(${JSON.stringify(THEME_KEY)}, "dark");
      const write = Document.prototype.write;
      Document.prototype.write = function (...markup) {
        write.apply(this, markup);
        window.firstPaint = {
          theme: this.documentElement.dataset.theme,
          loading: this.querySelector('main[aria-busy="true"]') !== null,
          background: getComputedStyle(this.querySelector("#root > div")).backgroundColor,
          colorScheme: getComputedStyle(this.documentElement).colorScheme,
        };
      };
    `,
  });
  await unlock(page);
  await expectDecrypted(page);
  const firstPaint = await page.evaluate(
    () => (globalThis as unknown as { firstPaint: unknown }).firstPaint,
  );
  expect(firstPaint).toEqual({
    theme: "dark",
    loading: true,
    background: NUIT,
    colorScheme: "dark",
  });
});

test("en Système, l'écran de mot de passe suit le système pendant qu'il est ouvert", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", NUIT);
  expect(await themeColor(page)).toEqual(["#0a0c26"]);
});

test("un thème mémorisé s'applique aussi à l'écran de mot de passe", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript((key) => localStorage.setItem(key, "light"), THEME_KEY);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await expect(html(page)).toHaveCSS("color-scheme", "light only");
  await expect(page.locator("body")).toHaveCSS("background-color", CREME);
  expect(await themeColor(page)).toEqual(["#fff6e5"]);
  await expectReadable(page, ["Mot de passe", "Se souvenir de moi", "Entrer"]);
});

test("le menu Réglages: titré, sections Thème et Affichage au clavier, cible de 44 px, focus visible", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  // Matinée figée: le soir, l'ouverture de la vue jour fait défiler jusqu'à l'heure (D031)
  // et la pastille sortirait de l'écran.
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await unlock(page);
  await expectDecrypted(page);

  // Pastille de 36 px dont la cible déborde de 4 px: un tap à 3 px du bord l'atteint encore.
  const box = (await settingsButton(page).boundingBox())!;
  expect([box.width, box.height]).toEqual([36, 36]);
  const group = page.getByRole("group", { name: "Thème" });
  const [middleX, middleY] = [box.x + box.width / 2, box.y + box.height / 2];
  for (const [x, y] of [
    [middleX, box.y - 3],
    [box.x + box.width + 3, middleY],
    [middleX, box.y + box.height + 3],
    [box.x - 3, middleY],
  ] as const) {
    await page.mouse.click(x, y);
    await expect(group, `${x}, ${y}`).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(group).toBeHidden();
  }

  // Bouton à l'engrenage, nommé Réglages quel que soit le thème, qui dit son état.
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "false");
  await settingsButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(settingsMenu(page)).toBeVisible();
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(group).toBeVisible();
  // Titre, section Thème, section Affichage, puis Se déconnecter en bas, sous un trait.
  const order = await settingsMenu(page).evaluate((menu) =>
    [...menu.querySelectorAll("p, legend, button")].map((node) => node.textContent),
  );
  expect(order).toEqual(["Réglages", "Thème", "Affichage", "Se déconnecter"]);
  const affichage = page.getByRole("group", { name: "Affichage" });
  await expect(affichage.getByRole("switch", { name: "Créneaux libres" })).toBeVisible();
  await expect(affichage.getByRole("switch", { name: "Dino+" })).toBeVisible();
  await expect(group.getByRole("radio")).toHaveCount(3);
  await expect(page.getByRole("radio", { name: "Système" })).toBeChecked();
  for (const label of ["Clair", "Sombre", "Système"]) {
    const row = page.locator("label").filter({ has: page.getByRole("radio", { name: label }) });
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }

  // Tab entre dans le menu, les flèches passent d'un thème à l'autre, Échap le referme.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Système" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "Système" })).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("radio", { name: "Sombre" })).toBeChecked();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(settingsButton(page)).toHaveAccessibleName("Réglages");
  // Tab passe aux bascules des créneaux libres et de Dino+, puis à Se déconnecter, focus visible.
  await page.keyboard.press("Tab");
  const toggle = page.getByRole("switch", { name: "Créneaux libres" });
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  const dinoPlus = page.getByRole("switch", { name: "Dino+" });
  await expect(dinoPlus).toBeFocused();
  await expect(dinoPlus).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  const logout = page.getByRole("button", { name: "Se déconnecter" });
  await expect(logout).toBeFocused();
  await expect(logout).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Escape");
  await expect(group).toBeHidden();
  await expect(settingsButton(page)).toBeFocused();
  await expect(settingsButton(page)).toHaveCSS("outline-style", "solid");
});

for (const scheme of ["light", "dark"] as const) {
  test(`en thème ${scheme === "light" ? "clair" : "sombre"}, le menu Réglages reste lisible`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    // Date figée: à la date du jour, la semaine peut montrer une carte estompée, dont l'anneau
    // de focus est porté par sa ligne et non par le bouton mesuré ici.
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);
    await settingsButton(page).click();
    await expect(page.getByRole("group", { name: "Thème" })).toBeVisible();
    // Titre et légendes comptent parmi les textes mesurés; ici, les contrôles.
    await expect(page.getByRole("group", { name: "Affichage" })).toBeVisible();
    await expectReadable(page, [
      "Réglages",
      "Clair",
      "Sombre",
      "Système",
      "Créneaux libres",
      "Dino+",
      "Se déconnecter",
    ]);
    // Menu ouvert, aucune violation WCAG 2.2 AA grave ou critique (D017). Sauf target-size:
    // axe prend les contrôles de l'en-tête restés sous la couche du dessus pour des voisins
    // qui masquent les radios; la cible est la ligne de 44 px entière, vérifiée plus haut.
    const { violations } = await new AxeBuilder({ page })
      .include("[popover]")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
      .disableRules(["target-size"])
      .analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });
}

test("à tous les formats, en clair et en sombre, le bouton Réglages tient dans l'en-tête sans rien pousser ni couper le titre", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await unlock(page);
  await expectDecrypted(page);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1360, height: 800 },
    { width: 1359, height: 800 },
    { width: 1024, height: 768 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 320, height: 640 },
    { width: 320, height: 568 },
  ]) {
    for (const scheme of ["light", "dark"] as const) {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      const where = `${viewport.width}x${viewport.height} ${scheme}`;
      await expect(html(page), where).toHaveAttribute("data-theme", scheme);
      const header = page.locator("header").first();
      if (viewport.width >= 1024) {
        // À côté du sélecteur, "Semaine du 7 au 11 décembre" tient toujours sur une ligne.
        const title = page.getByRole("heading", { level: 1 });
        await expect(title).toHaveText("Semaine du 7 au 11 décembre");
        expect((await title.boundingBox())!.height, where).toBeLessThan(30);
      }
      const button = (await settingsButton(page).boundingBox())!;
      const bar = (await header.boundingBox())!;
      // Dans l'en-tête, sans déborder de la page ni chevaucher un autre contrôle.
      expect(button.x + button.width, where).toBeLessThanOrEqual(viewport.width - 12);
      expect(button.y, where).toBeGreaterThanOrEqual(bar.y);
      expect(await html(page).evaluate((root) => root.scrollWidth), where).toBe(viewport.width);
      for (const other of await header.getByRole("button").all()) {
        const name = (await other.getAttribute("aria-label")) ?? (await other.textContent());
        if (name === "Réglages") continue;
        const rect = (await other.boundingBox())!;
        const apart =
          rect.x >= button.x + button.width ||
          rect.x + rect.width <= button.x ||
          rect.y >= button.y + button.height ||
          rect.y + rect.height <= button.y;
        expect(apart, `${where}: ${name}`).toBe(true);
      }
      // Ouvert, le menu se pose sous le bouton, aligné sur son bord droit, entier dans l'écran.
      await settingsButton(page).click();
      const menu = (await page.locator("[popover]:popover-open").boundingBox())!;
      expect(menu.y, where).toBeCloseTo(button.y + button.height + 8, 0);
      expect(menu.x + menu.width, where).toBeCloseTo(button.x + button.width, 0);
      expect(menu.x, where).toBeGreaterThanOrEqual(0);
      // Le bouton de déconnexion (#73) y tient entier, sur 44 px de haut, dans l'écran.
      const logout = (await page.getByRole("button", { name: "Se déconnecter" }).boundingBox())!;
      expect(logout.height, where).toBeGreaterThanOrEqual(44);
      expect(logout.x, where).toBeGreaterThanOrEqual(menu.x);
      expect(logout.x + logout.width, where).toBeLessThanOrEqual(menu.x + menu.width);
      expect(logout.y + logout.height, where).toBeLessThanOrEqual(
        Math.min(menu.y + menu.height, viewport.height),
      );
      // La bascule des créneaux libres (#70) aussi, sa ligne de 44 px au-dessus de la déconnexion.
      const toggle = (await page
        .locator("label")
        .filter({ has: page.getByRole("switch", { name: "Créneaux libres" }) })
        .boundingBox())!;
      expect(toggle.height, where).toBeGreaterThanOrEqual(44);
      expect(toggle.x, where).toBeGreaterThanOrEqual(menu.x);
      expect(toggle.x + toggle.width, where).toBeLessThanOrEqual(menu.x + menu.width);
      expect(toggle.y + toggle.height, where).toBeLessThanOrEqual(logout.y);
      await page.keyboard.press("Escape");
    }
  }
});
