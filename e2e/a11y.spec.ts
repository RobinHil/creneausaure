import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, settled, unlock, weekViewOnly } from "./unlock.ts";

// Analyse automatique axe-core des écrans principaux (D017): aucune violation grave ou
// critique des règles WCAG 2.2 A et AA, en clair et en sombre, aux deux viewports.
const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

async function seriousViolations(page: Page) {
  // Sans transition ni animation, les couleurs se lisent à leur valeur finale.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settled(page);
  const { violations, passes } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  // Une analyse qui ne passe aucune règle n'a rien regardé.
  expect(passes.length).toBeGreaterThan(0);
  return violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map(({ id, impact, nodes }) => ({
      id,
      impact,
      targets: nodes.map((node) => node.target.join(" ")),
    }));
}

/** Ouvre la page déchiffrée à l'heure donnée, en vue jour. */
async function openDay(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme === "light" ? "thème clair" : "thème sombre", () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
    });

    test("écran de mot de passe, avant et après une erreur", async ({ page }) => {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("button", { name: "Entrer" })).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
      await unlock(page, { password: "pas le bon mot de passe" });
      await expect(page.getByRole("alert")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("vue jour avec cours passés, en cours et à venir", async ({ page }) => {
      await openDay(page, "2026-12-09T10:00:00+01:00");
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("détail d'un cours", async ({ page }) => {
      await openDay(page, "2026-12-09T10:00:00+01:00");
      await page.getByRole("main").getByRole("listitem").getByRole("button").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("détail d'un cours en distanciel avec son lien Teams", async ({ page }) => {
      await openDay(page, "2026-12-09T10:00:00+01:00");
      await page
        .getByRole("button", { name: "Cyber, Sécurité système, 14:00 - 16:00, Distanciel" })
        .click();
      await expect(page.getByRole("link", { name: "Rejoindre sur Teams" })).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("état vide", async ({ page }) => {
      // Dimanche 13 décembre: aucune des deux classes n'a cours.
      await openDay(page, "2026-12-13T18:00:00+01:00");
      await page.getByRole("button", { name: "Jour précédent" }).click();
      await expect(page.getByText("Rien aujourd'hui.")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("bandeau des données périmées", async ({ page }) => {
      await openDay(page, "2026-12-11T10:00:00+01:00");
      await expect(page.getByText("Zeus boude peut-être.")).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test("vue semaine", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
      await unlock(page);
      await expectDecrypted(page);
      // Sous 64rem, la vue semaine se choisit dans l'en-tête.
      if (!isWide(page)) await page.getByRole("button", { name: "Semaine", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Semaine du");
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}

/** Contrôle qui a le focus: nom, position dans la page et anneau de focus. */
function focusedControl(page: Page) {
  return page.locator("html").evaluate((root) => {
    // tsconfig des e2e sans DOM: on passe par le document de la racine.
    const doc = root.ownerDocument;
    const view = doc.defaultView!;
    const element = doc.activeElement as typeof root | null;
    if (!element || element === doc.body) return null;
    const box = element.getBoundingClientRect();
    const ring = view.getComputedStyle(element);
    return {
      name:
        element.getAttribute("aria-label") ??
        (element as unknown as { innerText: string }).innerText.trim(),
      card: element.closest("main li") !== null,
      // Colonne de cartes (classe, ou classe d'un jour en vue semaine), -1 hors des cartes.
      column: [...doc.querySelectorAll("main ol")].findIndex((list) => list.contains(element)),
      x: box.left + view.scrollX,
      y: box.top + view.scrollY,
      height: box.height,
      // L'anneau entier, décalé de 2 px, tient dans la fenêtre.
      inView:
        box.left >= 5 &&
        box.top >= 5 &&
        box.right <= view.innerWidth - 5 &&
        box.bottom <= view.innerHeight - 5,
      ring: `${ring.outlineStyle} ${ring.outlineWidth} ${ring.outlineColor}`,
    };
  });
}

type Focused = NonNullable<Awaited<ReturnType<typeof focusedControl>>>;

/** Ordre de lecture: ligne par ligne (boîtes qui se chevauchent en hauteur), puis de gauche à droite. */
const readsBefore = (one: Focused, other: Focused) => {
  const sameRow = Math.min(one.y + one.height, other.y + other.height) - Math.max(one.y, other.y);
  return sameRow > 0 ? one.x < other.x : one.y < other.y;
};

/**
 * Ordre d'une grille de colonnes: colonne par colonne de gauche à droite, puis de haut en
 * bas, deux cours parallèles de même début de gauche à droite.
 */
const columnBefore = (one: Focused, other: Focused) =>
  one.column !== other.column
    ? one.column < other.column
    : one.y < other.y || (one.y === other.y && one.x < other.x);

const arrows = {
  jour: ["Jour précédent", "Jour suivant"],
  semaine: ["Semaine précédente", "Semaine suivante"],
};

for (const view of ["jour", "semaine"] as const) {
  test(`au clavier, Tab parcourt la vue ${view} dans l'ordre visuel avec l'anneau rose`, async ({
    page,
  }) => {
    if (view === "semaine") weekViewOnly(page);
    else await dayView(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);
    const cards = await page.locator("main li > button").count();

    const visited: Focused[] = [];
    for (let step = 0; step < 100; step++) {
      await page.keyboard.press("Tab");
      const focused = await focusedControl(page);
      if (
        !focused ||
        visited.some((v) => v.name === focused.name && v.x === focused.x && v.y === focused.y)
      )
        break;
      visited.push(focused);
    }

    const header = visited.filter((v) => !v.card);
    const courses = visited.filter((v) => v.card);
    expect(header.map((v) => v.name)).toEqual(
      expect.arrayContaining([
        "Jour",
        "Semaine",
        ...arrows[view],
        "Installer l'application",
        "Réglages",
      ]),
    );
    // Vue, trois semaines, deux flèches, l'installation (son aide sous Chromium sans la
    // boîte du navigateur, D041) et les réglages, puis les têtes Cyber et Dev du filtre de
    // classe (D048): deux en vue jour, deux par jour en vue semaine (six jours).
    const heads = header.filter((v) => /^Afficher seulement\s/.test(v.name));
    expect(header.length - heads.length).toBe(9);
    expect(heads).toHaveLength(view === "jour" ? 2 : 12);
    expect(header.slice(-heads.length)).toEqual(heads);
    expect(courses.length).toBe(cards);
    expect(cards).toBeGreaterThan(0);
    // En-tête d'abord, puis les cartes.
    expect(visited.findIndex((v) => v.card)).toBe(header.length);
    for (let i = 1; i < header.length; i++) {
      expect(readsBefore(header[i - 1]!, header[i]!), header[i]!.name).toBe(true);
    }
    for (let i = 1; i < courses.length; i++) {
      expect(columnBefore(courses[i - 1]!, courses[i]!), courses[i]!.name).toBe(true);
    }
    for (const focused of visited) {
      expect(focused.ring, focused.name).toBe("solid 3px rgb(255, 46, 136)");
      expect(focused.inView, focused.name).toBe(true);
    }
  });
}

/**
 * Cibles tactiles de moins de 44 px de côté: chaque contrôle visible doit répondre à un tap
 * à 21.5 px de son centre, dans les quatre directions. Les cartes de cours en sont
 * exemptées: leur hauteur est la durée du cours (WCAG 2.5.8, présentation essentielle, D017).
 */
async function smallTargets(page: Page) {
  return page.locator("button, input, select, a[href]").evaluateAll((controls) => {
    type Control = (typeof controls)[number];
    const doc = controls[0]!.ownerDocument;
    const small: string[] = [];
    const measured: string[] = [];
    for (const control of controls) {
      if (!control.checkVisibility() || control.closest("main li")) continue;
      // Une case à cocher se touche par tout son libellé.
      const target = (control.closest("label") ?? control) as Control;
      target.scrollIntoView({ block: "center", inline: "center" });
      const box = target.getBoundingClientRect();
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const hits = (dx: number, dy: number) => {
        const hit = doc.elementFromPoint(x + dx, y + dy);
        return hit !== null && target.contains(hit);
      };
      // Contrôle recouvert, comme la page derrière le panneau de détail: hors de portée.
      if (!hits(0, 0)) continue;
      const text = (target as unknown as { innerText: string }).innerText.trim();
      const name = control.getAttribute("aria-label") ?? (text || control.id);
      measured.push(name);
      const reach = 21.5;
      if (![hits(-reach, 0), hits(reach, 0), hits(0, -reach), hits(0, reach)].every(Boolean)) {
        small.push(`${name} (${box.width.toFixed(0)}x${box.height.toFixed(0)})`);
      }
    }
    return { small, measured };
  });
}

test("chaque contrôle offre une cible tactile d'au moins 44 px", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Entrer" })).toBeVisible();
  let targets = await smallTargets(page);
  expect(targets.small).toEqual([]);
  expect(targets.measured).toEqual(
    expect.arrayContaining(["password", "Se souvenir de moi", "Entrer"]),
  );

  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await unlock(page);
  await expectDecrypted(page);
  targets = await smallTargets(page);
  expect(targets.small).toEqual([]);
  expect(targets.measured.length).toBeGreaterThanOrEqual(7);

  await page.getByRole("main").getByRole("listitem").getByRole("button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // Sous 64rem, la feuille dépliée montre tous ses contrôles, poignée comprise (#78).
  if (!isWide(page)) {
    await page.getByRole("button", { name: "Déplier le détail" }).click();
    await settled(page);
  }
  targets = await smallTargets(page);
  expect(targets.small).toEqual([]);
  expect(targets.measured.filter((name) => name === "Fermer")).toHaveLength(2);

  // Lien Teams d'un cours en distanciel
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Cyber, Sécurité système, 14:00 - 16:00, Distanciel" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  targets = await smallTargets(page);
  expect(targets.small).toEqual([]);
  expect(targets.measured).toContain("Rejoindre sur Teams");
});

for (const view of ["jour", "semaine"] as const) {
  test(`pour un lecteur d'écran, la vue ${view} ignore les dinos et nomme Cyber et Dev`, async ({
    page,
  }) => {
    if (view === "semaine") weekViewOnly(page);
    else await dayView(page);
    await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
    await unlock(page);
    await expectDecrypted(page);

    // Seul dessin annoncé: le marqueur de l'heure, par son texte.
    for (const image of await page.getByRole("img").all()) {
      await expect(image).toHaveAccessibleName(/^Il est \d\d:\d\d$/);
    }
    // Aucun dessin visible hors d'une branche cachée aux lecteurs d'écran.
    const exposed = await page
      .locator("svg, img")
      .filter({ visible: true })
      .evaluateAll(
        (images) =>
          images.filter(
            (image) => !image.closest('[aria-hidden="true"]') && image.getAttribute("alt") !== "",
          ).length,
      );
    expect(exposed).toBe(0);

    const names = await page
      .getByRole("main")
      .getByRole("listitem")
      .getByRole("button")
      .evaluateAll((cards) => cards.map((card) => card.getAttribute("aria-label")));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name).toMatch(/^(Cyber|Dev), /);
    expect(names.some((name) => name!.startsWith("Cyber, "))).toBe(true);
    expect(names.some((name) => name!.startsWith("Dev, "))).toBe(true);
  });
}

test("pour un lecteur d'écran, le gardien de l'écran de mot de passe est ignoré", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Entrer" })).toBeVisible();
  await expect(page.getByRole("img")).toHaveCount(0);
  await expect(page.locator(".rempart")).toHaveAttribute("aria-hidden", "true");
});
