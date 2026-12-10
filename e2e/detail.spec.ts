import { expect, test, type Page } from "@playwright/test";
import { unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Partiel Cryptographie (cyber, 10:15-12:15,
// Amphi 4, Ada Lovelace) est un examen avec une description.
const EXAM_NAME = "Cyber, Examen, Partiel Cryptographie, 10:15 - 12:15, Amphi 4";
const card = (page: Page, name = EXAM_NAME) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.getByRole("dialog");
const isNarrow = (page: Page) => page.viewportSize()!.width < 1024;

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
  await expect(dialog.getByText("Examen", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Mercredi 9 décembre, 10:15 - 12:15")).toBeVisible();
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
    (page: Page) => panel(page).getByRole("button", { name: "Fermer" }).last().click(),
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
  if (isNarrow(page)) {
    expect(box.x).toBe(0);
    expect(box.width).toBe(viewport.width);
    expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
    await expect(sheet).toHaveCSS("border-top-left-radius", "18px");
    // Poignée de 44 x 5 px en haut de la feuille
    const handle = (await sheet.locator('[aria-hidden="true"]').first().boundingBox())!;
    expect([handle.width, handle.height]).toEqual([44, 5]);
    expect(backdrop).toBe("rgba(23, 19, 26, 0.45)");
  } else {
    expect(box.width).toBe(360);
    expect(box.x + box.width).toBeLessThan(viewport.width);
    await expect(sheet).toHaveCSS("box-shadow", /(^|, )rgb\(23, 19, 26\) 3px 3px 0px 0px$/);
    expect(backdrop).toBe("rgba(0, 0, 0, 0)");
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
      // Marque lisible sans la couleur: texte et icône, sans débordement de la carte
      const mark = online.getByText("Distanciel", { exact: true });
      await expect(mark).toBeVisible();
      await expect(mark.locator("xpath=..").locator("svg")).toBeVisible();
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
      const box = (await dialog.locator("> div").boundingBox())!;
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
  await expect(dialog.getByText("TP noté", { exact: true })).toBeVisible();
  // La description "TP Noté" ne fait que répéter le type: pas de seconde ligne.
  await expect(dialog.getByText("TP Noté", { exact: true })).toHaveCount(0);
  await expect(dialog.getByRole("link")).toHaveCount(0);
});

test("le détail d'un examen dans deux salles les montre une par ligne", async ({ page }) => {
  const name = "Dev, Examen, QCM Bases de données, 10:15 - 11:00, VJ-305, VJ-306";
  await openAt(page, "2026-12-10T09:00:00+01:00", name);
  await card(page, name).click();
  const rooms = panel(page).locator("p.font-mono");
  await expect(rooms).toHaveText("VJ-305\nVJ-306", { useInnerText: true });
  const lineHeight = await rooms.evaluate((el) =>
    parseFloat(el.ownerDocument.defaultView!.getComputedStyle(el).lineHeight),
  );
  expect((await rooms.boundingBox())!.height).toBeGreaterThan(lineHeight * 1.5);
});
