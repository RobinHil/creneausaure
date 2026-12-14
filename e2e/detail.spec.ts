import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, settled, unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Partiel Cryptographie (cyber, 10:15-12:15,
// Amphi 4, Ada Lovelace) est un examen avec une description.
const EXAM_NAME = "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4";
const card = (page: Page, name = EXAM_NAME) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.getByRole("dialog");
const isNarrow = (page: Page) => page.viewportSize()!.width < 1024;
/**
 * Cadre du détail tenu dans la fenêtre: le panneau, ou sous 64rem le <dialog>, car la feuille
 * au cran moyen continue sous le bord de l'écran (#78, e2e/sheet.spec.ts).
 */
const frame = (page: Page) => (isNarrow(page) ? panel(page) : panel(page).locator("> div"));

async function openAt(page: Page, now = "2026-12-09T09:00:00+01:00", name = EXAM_NAME) {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
  await expect(card(page, name)).toBeVisible();
}

test("chaque carte annonce sa classe, sa matière, ses horaires et sa salle", async ({ page }) => {
  await openAt(page);
  await expect(card(page, "Cyber, Réseaux avancés, 08:00 - 10:00, KB-604")).toBeVisible();
});

test("parcours 8: un clic sur une carte ouvre son détail complet", async ({ page }) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName("Partiel Cryptographie");
  await expect(dialog.getByRole("heading", { name: "Partiel Cryptographie" })).toHaveCSS(
    "font-size",
    "28px",
  );
  await expect(dialog.getByText("Cyber", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Partiel", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Épreuve, d'après l'intitulé", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Mercredi 9 décembre, 10:15 - 12:15 (2 h)")).toBeVisible();
  await expect(dialog.getByText("Amphi 4", { exact: true })).toHaveCSS(
    "font-family",
    /^"Space Mono"/,
  );
  await expect(dialog.getByText("Ada Lovelace", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Partiel sur table, calculatrice interdite.")).toBeVisible();
});

test("parcours 8: Entrée sur une carte ouvre le détail, Échap le ferme et rend le focus", async ({
  page,
}) => {
  await openAt(page);
  const title = page.getByRole("heading", { level: 1 });
  const shown = await title.textContent();
  await card(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText("Partiel Cryptographie");
  // Les flèches ne changent ni le jour ni la semaine derrière le panneau.
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText(shown!);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(card(page)).toBeFocused();
});

test("parcours 8: un tap sur une carte ouvre le détail", async ({ page }) => {
  test.skip(!isNarrow(page), "tactile sur mobile seulement");
  await openAt(page);
  await card(page).tap();
  await expect(panel(page)).toBeVisible();
});

for (const [how, close] of [
  [
    "le bouton fermer rond",
    (page: Page) => panel(page).getByRole("button", { name: "Fermer" }).first().click(),
  ],
  [
    "le bouton Fermer",
    async (page: Page) => {
      // Sous 64rem, le bouton attend sous le cran moyen de la feuille (#78).
      if (isNarrow(page)) {
        await panel(page).getByRole("button", { name: "Déplier le détail" }).click();
        await settled(page);
      }
      await panel(page).getByRole("button", { name: "Fermer" }).last().click();
    },
  ],
  [
    "un clic hors du panneau",
    (page: Page) => (isNarrow(page) ? page.touchscreen.tap(5, 5) : page.mouse.click(5, 5)),
  ],
] as const) {
  test(`parcours 8: ${how} ferme le panneau et rend le focus à la carte`, async ({ page }) => {
    await openAt(page);
    await card(page).click();
    await expect(panel(page)).toBeVisible();
    await close(page);
    await expect(panel(page)).toBeHidden();
    await expect(card(page)).toBeFocused();
  });
}

test("Tab garde le focus dans le panneau", async ({ page }) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  const inside = () => dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement));
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await inside()).toBe(true);
  }
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await inside()).toBe(true);
  }
});

test("le panneau est une feuille du bas sous 64rem et un panneau latéral au-delà", async ({
  page,
}) => {
  await openAt(page);
  await card(page).click();
  const dialog = panel(page);
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  const sheet = dialog.locator("> div");
  const backdrop = await dialog.evaluate(
    (el) => el.ownerDocument.defaultView!.getComputedStyle(el, "::backdrop").backgroundColor,
  );
  // Modal avec voile sous 64rem; à côté de la grille, ni voile ni page inerte (D026).
  const modal = await dialog.evaluate((el) => el.matches(":modal"));
  if (isNarrow(page)) {
    expect(box.x).toBe(0);
    expect(box.width).toBe(viewport.width);
    expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
    await expect(sheet).toHaveCSS("border-top-left-radius", "18px");
    // Poignée de 44 x 5 px en haut de la feuille
    const handle = (await sheet.getByRole("button", { name: "Déplier le détail" }).boundingBox())!;
    expect([handle.width, handle.height]).toEqual([44, 5]);
    expect(backdrop).toBe("rgba(23, 19, 26, 0.45)");
    expect(modal).toBe(true);
  } else {
    expect(box.width).toBe(360);
    expect(box.x + box.width).toBeLessThan(viewport.width);
    await expect(sheet).toHaveCSS("box-shadow", /(^|, )rgb\(23, 19, 26\) 3px 3px 0px 0px$/);
    expect(modal).toBe(false);
  }
});

// Démonstration: Sécurité système (cyber, mercredi 9, 14:00-16:00) en distanciel avec un
// faux lien Teams; Réseaux avancés (cyber, jeudi 10, 13:30-16:30) en TP noté; QCM Bases
// de données (dev, jeudi 10) dans deux salles.
const ONLINE_NAME = "Cyber, Sécurité système, 14:00 - 16:00, Distanciel";
const TEAMS_URL = "https://teams.microsoft.com/meet/0000000000000?p=Demo";
const FORMATS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
] as const;

for (const colorScheme of ["light", "dark"] as const) {
  for (const viewport of FORMATS) {
    test(`distanciel et lien Teams en ${viewport.width}x${viewport.height}, thème ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await openAt(page);
      const online = card(page, ONLINE_NAME);
      await online.scrollIntoViewIfNeeded();
      // Marque lisible sans la couleur: texte et caméra (à la suite des horaires, ou devant le
      // texte quand elle n'y tient pas), sans débordement de la carte
      const mark = online.getByText("Distanciel", { exact: true });
      await expect(mark).toBeVisible();
      const camera = online.locator("svg:not([data-dino] svg)");
      await expect(camera).toHaveCount(1);
      await expect(camera).toBeVisible();
      const [cameraBox, onlineBox] = await Promise.all([
        camera.boundingBox(),
        online.boundingBox(),
      ]);
      expect(cameraBox!.x + cameraBox!.width).toBeLessThanOrEqual(onlineBox!.x + onlineBox!.width);
      // Colonne étroite: le mot finit en points de suspension, jamais hors de la carte.
      const [markBox, cardBox] = await Promise.all([mark.boundingBox(), online.boundingBox()]);
      expect(markBox!.x + markBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
      expect(markBox!.y + markBox!.height).toBeLessThanOrEqual(cardBox!.y + cardBox!.height);
      await online.click();
      const dialog = panel(page);
      await expect(dialog.getByText("Distanciel", { exact: true })).toBeVisible();
      const link = dialog.getByRole("link", { name: "Rejoindre sur Teams" });
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport();
      await expect(link).toHaveAttribute("href", TEAMS_URL);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
      // Cible tactile de 44 px; panneau et page tenus dans la fenêtre, sans défilement horizontal
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const box = (await frame(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
      expect(
        await page.evaluate(() => {
          const root = (
            globalThis as unknown as {
              document: { documentElement: { scrollWidth: number; clientWidth: number } };
            }
          ).document.documentElement;
          return root.scrollWidth <= root.clientWidth;
        }),
      ).toBe(true);
      // La salle absente n'a pas de ligne vide
      await expect(dialog.locator("p.font-mono")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(online).toBeFocused();
    });
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  for (const viewport of FORMATS) {
    test(`pastille TP noté tenue dans sa carte en ${viewport.width}x${viewport.height}, thème ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      const name = "Cyber, TP noté, Réseaux avancés, 13:30 - 16:30, KB-604";
      await openAt(page, "2026-12-10T09:00:00+01:00", name);
      const tp = card(page, name);
      await tp.scrollIntoViewIfNeeded();
      const badge = tp.getByText("TP noté", { exact: true });
      await expect(badge).toBeVisible();
      const [badgeBox, cardBox] = await Promise.all([badge.boundingBox(), tp.boundingBox()]);
      expect(badgeBox!.x).toBeGreaterThanOrEqual(cardBox!.x);
      expect(badgeBox!.x + badgeBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
      expect(badgeBox!.y + badgeBox!.height).toBeLessThanOrEqual(cardBox!.y + cardBox!.height);
    });
  }
}

test("le type d'activité passe en pastille sur la carte et en ligne dans le détail", async ({
  page,
}) => {
  const name = "Cyber, TP noté, Réseaux avancés, 13:30 - 16:30, KB-604";
  await openAt(page, "2026-12-10T09:00:00+01:00", name);
  const tp = card(page, name);
  await expect(tp.getByText("TP noté", { exact: true })).toBeVisible();
  await tp.click();
  const dialog = panel(page);
  // Étiquette d'examen et ligne du type.
  await expect(dialog.getByText("TP noté", { exact: true })).toHaveCount(2);
  await expect(dialog.getByText("TP noté", { exact: true }).last()).toBeVisible();
  // La description "TP Noté" ne fait que répéter le type: pas de seconde ligne.
  await expect(dialog.getByText("TP Noté", { exact: true })).toHaveCount(0);
  await expect(dialog.getByRole("link")).toHaveCount(0);
});

test("le détail d'un examen dans deux salles les montre une par ligne", async ({ page }) => {
  const name = "Dev, QCM, QCM Bases de données, 10:15 - 11:00, VJ-305, VJ-306";
  await openAt(page, "2026-12-10T09:00:00+01:00", name);
  await card(page, name).click();
  const rooms = panel(page).locator("p.font-mono");
  await expect(rooms).toHaveText("VJ-305\nVJ-306", { useInnerText: true });
  const lineHeight = await rooms.evaluate((el) =>
    parseFloat(el.ownerDocument.defaultView!.getComputedStyle(el).lineHeight),
  );
  expect((await rooms.boundingBox())!.height).toBeGreaterThan(lineHeight * 1.5);
});

// Panneau latéral non modal à partir de 64rem (#63, D026)
const desktopOnly = (testInfo: { project: { name: string } }) =>
  test.skip(testInfo.project.name !== "desktop", "format fixé par le test");
const COURSE_NAME = "Cyber, Réseaux avancés, 08:00 - 10:00, KB-604";
const closeButton = (page: Page) => panel(page).getByRole("button", { name: "Fermer" }).first();

/** Ouvre la vue demandée, mémorisée avant chaque chargement de la page. */
async function openView(page: Page, view: "jour" | "semaine") {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key!, value!),
    [VIEW_KEY, view === "jour" ? "day" : "week"],
  );
  await openAt(page);
  const title = expect(page.getByRole("heading", { level: 1 }));
  await (view === "jour" ? title.not : title).toHaveText(/^Semaine du/);
}

/** Vrai si la page ne défile pas à l'horizontale. */
const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => {
    const root = (
      globalThis as unknown as {
        document: { documentElement: { scrollWidth: number; clientWidth: number } };
      }
    ).document.documentElement;
    return root.scrollWidth <= root.clientWidth;
  });

/**
 * Colonne de la vue jour, centrée dans la bande de <main> qui glisse par `translate` quand
 * le panneau s'ouvre (D026, D040).
 */
const dayColumn = (page: Page) => page.getByRole("main").locator("> div");

test("vue jour avec la place: ouvrir le panneau ne bouge pas la grille d'un pixel", async ({
  page,
}, testInfo) => {
  desktopOnly(testInfo);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openView(page, "jour");
  await settled(page);
  const grid = dayColumn(page);
  const before = await Promise.all([grid.boundingBox(), card(page).boundingBox()]);
  await card(page).click();
  await expect(panel(page)).toBeVisible();
  await settled(page);
  const after = await Promise.all([grid.boundingBox(), card(page).boundingBox()]);
  expect(after).toEqual(before);
  const box = (await panel(page).boundingBox())!;
  expect(before[0]!.x + before[0]!.width).toBeLessThanOrEqual(box.x - 24);
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const) {
  test(`vue jour en ${viewport.width}x${viewport.height}: la grille se décale juste assez, en transition`, async ({
    page,
  }, testInfo) => {
    desktopOnly(testInfo);
    await page.setViewportSize(viewport);
    await openView(page, "jour");
    await settled(page);
    const grid = dayColumn(page);
    const before = (await grid.boundingBox())!;
    // La bande glisse sans mise en page; seule la colonne trop large se resserre, d'un coup.
    const band = page.getByRole("main");
    await expect(band).toHaveCSS("transition-property", "translate");
    await expect(band).toHaveCSS("transition-duration", "0.15s");
    await card(page).click();
    await expect(panel(page)).toBeVisible();
    await settled(page);
    const after = (await grid.boundingBox())!;
    const box = (await panel(page).boundingBox())!;
    // Bord droit 24 px avant le panneau, bord gauche dans la page, largeur gardée si elle tient.
    expect(after.x + after.width).toBeCloseTo(box.x - 24, 0);
    expect(after.x).toBeGreaterThanOrEqual(0);
    expect(after.width).toBeCloseTo(Math.min(before.width, box.x - 24), 0);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await settled(page);
    expect(await grid.boundingBox()).toEqual(before);
  });
}

for (const view of ["jour", "semaine"] as const) {
  test(`vue ${view}: une autre carte remplace le cours dans le panneau ouvert`, async ({
    page,
  }) => {
    test.skip(isNarrow(page), "panneau latéral à partir de 64rem");
    await openView(page, view);
    await card(page).click();
    const dialog = panel(page);
    await expect(dialog).toHaveAccessibleName("Partiel Cryptographie");
    await expect(closeButton(page)).toBeFocused();
    // Ni fermeture ni réouverture: le même <dialog> reste ouvert.
    const same = (await dialog.elementHandle())!;
    await same.evaluate((el) => {
      el.setAttribute("data-closes", "0");
      el.addEventListener("close", () =>
        el.setAttribute("data-closes", String(Number(el.getAttribute("data-closes")) + 1)),
      );
    });
    const live = dialog.locator("[aria-live=polite]");
    await expect(live).toHaveText("");
    await card(page, ONLINE_NAME).click();
    await expect(dialog).toHaveAccessibleName("Sécurité système");
    await expect(dialog.getByText("Distanciel", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Partiel Cryptographie")).toHaveCount(0);
    await expect(closeButton(page)).toBeFocused();
    await expect(live).toHaveText("Sécurité système, Mercredi 9 décembre, 14:00 - 16:00");
    expect(
      await same.evaluate((el) => [
        el.isConnected,
        el.hasAttribute("open"),
        el.getAttribute("data-closes"),
      ]),
    ).toEqual([true, true, "0"]);
    // Au clavier aussi: Entrée sur une autre carte, le focus revient dans le panneau.
    await card(page, COURSE_NAME).focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveAccessibleName("Réseaux avancés");
    await expect(closeButton(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(card(page, COURSE_NAME)).toBeFocused();
  });

  test(`vue ${view}: un clic hors des cartes et du panneau ferme sans atteindre ce qu'il touche`, async ({
    page,
  }) => {
    test.skip(isNarrow(page), "panneau latéral à partir de 64rem");
    await openView(page, view);
    const title = page.getByRole("heading", { level: 1 });
    const shown = await title.textContent();
    await card(page).click();
    await expect(panel(page)).toBeVisible();
    // Un clic dans le panneau ne le ferme pas.
    await panel(page).getByRole("heading").click();
    await expect(panel(page)).toBeVisible();
    await page
      .getByRole("button", { name: view === "jour" ? "Jour suivant" : "Semaine suivante" })
      .click();
    await expect(panel(page)).toBeHidden();
    await expect(title).toHaveText(shown!);
    await expect(card(page)).toBeFocused();
  });
}

test("vue semaine: deux séances d'une même matière s'annoncent par leurs horaires", async ({
  page,
}) => {
  test.skip(isNarrow(page), "panneau latéral à partir de 64rem");
  await openView(page, "semaine");
  await card(page, COURSE_NAME).click();
  const dialog = panel(page);
  await expect(dialog).toHaveAccessibleName("Réseaux avancés");
  await card(page, "Cyber, TP noté, Réseaux avancés, 13:30 - 16:30, KB-604").click();
  await expect(dialog.locator("[aria-live=polite]")).toHaveText(
    "Réseaux avancés, Jeudi 10 décembre, 13:30 - 16:30",
  );
  // Étiquette d'examen et ligne du type.
  await expect(dialog.getByText("TP noté", { exact: true })).toHaveCount(2);
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const viewport of FORMATS) {
    test(`panneau en ${viewport.width}x${viewport.height}, thème ${colorScheme}: grille dégagée et passage d'un cours à l'autre`, async ({
      page,
    }, testInfo) => {
      desktopOnly(testInfo);
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      const wide = viewport.width >= 1024;
      for (const view of wide ? (["jour", "semaine"] as const) : (["jour"] as const)) {
        await openView(page, view);
        await card(page).click();
        const dialog = panel(page);
        await expect(dialog).toBeVisible();
        await settled(page);
        const box = (await frame(page).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
        expect(await noHorizontalScroll(page)).toBe(true);
        if (!wide) {
          // Feuille modale: la page derrière ne se touche pas, un clic dehors ferme.
          expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);
          await page.mouse.click(5, 5);
          await expect(dialog).toBeHidden();
          continue;
        }
        if (view === "jour") {
          const grid = (await dayColumn(page).boundingBox())!;
          expect(grid.x + grid.width).toBeLessThanOrEqual(box.x - 24 + 0.5);
        }
        const online = card(page, ONLINE_NAME);
        await online.click();
        await expect(dialog).toHaveAccessibleName("Sécurité système");
        await settled(page);
        await expect(closeButton(page)).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(online).toBeFocused();
      }
    });
  }
}
