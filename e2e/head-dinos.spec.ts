import { expect, test, type Locator, type Page } from "@playwright/test";
import { VIEW_KEY, expectDecrypted, settled, unlock } from "./unlock.ts";

// Dinos des têtes du calendrier (#157): devant le nom du jour (titre de la vue jour, tête de
// chaque jour de la vue semaine) et dans chaque bouton de classe. Démonstration, mercredi 9
// décembre (Partiel Cryptographie): semaine du lundi 7 au samedi 12.
const NOW = "2026-12-09T10:00:00+01:00";

const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

const title = (page: Page) => page.getByRole("heading", { level: 1 });
/** Nom de chaque jour de la vue semaine, dino compris s'il est là (pas son double invisible). */
const WEEK_HEADS = "main span.font-titre[aria-hidden='true']:first-child";
const toggles = (page: Page) => page.getByRole("main").getByRole("button", { name: /^Afficher / });

async function open(page: Page, view: "day" | "week") {
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [VIEW_KEY, view]);
  await unlock(page);
  await expectDecrypted(page);
  await page
    .locator("html")
    .evaluate((root) =>
      root.ownerDocument.fonts.load('20px "Bagel Fat One"', "Mercredi 9 décembre"),
    );
  await settled(page);
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Head {
  /** Texte du nom, ce que la tête dit */
  text: string;
  /** Dino devant le nom, absent quand il s'est effacé */
  dino: (Box & { humeur: string | null; hidden: string | null }) | null;
  /** Texte rendu, sans le dino, et ligne qui le porte */
  label: Box;
  line: Box;
  room: Box;
  size: number;
}

/**
 * Têtes de jours mesurées: l'élément du nom, son dino s'il est là, le texte lui-même (Range sur
 * son nœud) et la place du parent. `selector` vise l'élément qui porte le dino et le texte.
 */
function heads(page: Page, selector: string): Promise<Head[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements.map((element) => {
      const svg = element.querySelector(":scope > svg");
      const textNode = [...element.childNodes].find((n) => n.nodeType === 3);
      const doc = element.ownerDocument;
      const range = doc.createRange();
      const target = textNode ?? element.querySelector("h1")!.firstChild!;
      range.selectNodeContents(target);
      const label = range.getBoundingClientRect();
      const line = element.getBoundingClientRect();
      const room = (element.closest("h1") ? element.parentElement! : element).parentElement!;
      const rect = svg?.getBoundingClientRect();
      return {
        text: element.textContent ?? "",
        dino:
          svg && rect && rect.width > 0
            ? {
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
                humeur: svg.getAttribute("data-humeur"),
                hidden: svg.getAttribute("aria-hidden"),
              }
            : null,
        label: { left: label.left, right: label.right, top: label.top, bottom: label.bottom },
        line: { left: line.left, right: line.right, top: line.top, bottom: line.bottom },
        room: {
          left: room.getBoundingClientRect().left,
          right: room.getBoundingClientRect().right,
          top: room.getBoundingClientRect().top,
          bottom: room.getBoundingClientRect().bottom,
        },
        size: parseFloat(doc.defaultView!.getComputedStyle(element).fontSize),
      };
    }),
  );
}

/** Le dino est devant le nom, à 4 px, centré sur sa ligne, de la hauteur du texte. */
function expectBeforeName(head: Head, what: string) {
  const dino = head.dino!;
  expect(dino, what).not.toBeNull();
  expect(dino.hidden, what).toBe("true");
  expect(head.label.left - dino.right, what).toBeCloseTo(4, 0);
  // Centré sur la ligne du nom, au demi-pixel près des arrondis
  const line = (head.line.top + head.line.bottom) / 2;
  expect((dino.top + dino.bottom) / 2, what).toBeCloseTo(line, 0);
  // Hauteur du texte, de la hauteur d'x à celle des capitales (0.5 à 1 fois la taille)
  const height = dino.bottom - dino.top;
  expect(height, what).toBeGreaterThanOrEqual(head.size * 0.5);
  expect(height, what).toBeLessThanOrEqual(head.size);
  // Rien ne dépasse de la place du nom
  expect(dino.left, what).toBeGreaterThanOrEqual(head.room.left - 0.5);
  expect(head.label.right, what).toBeLessThanOrEqual(head.room.right + 0.5);
}

interface Toggle {
  name: string;
  dino: (Box & { humeur: string | null; hidden: string | null; display: string }) | null;
  label: Box;
  button: Box;
}

function toggleBoxes(area: Locator): Promise<Toggle[]> {
  return area.evaluateAll((buttons) =>
    buttons.map((button) => {
      const doc = button.ownerDocument;
      const svg = button.querySelector(":scope > svg[data-humeur]");
      const label = button.querySelector(":scope > span")!;
      // Le libellé visible: ses nœuds de texte, sans la mention cachée "Afficher seulement"
      const range = doc.createRange();
      const words = [...label.childNodes].filter((n) => n.nodeType === 3);
      range.setStartBefore(words[0]!);
      range.setEndAfter(words.at(-1)!);
      const rect = svg?.getBoundingClientRect();
      const text = range.getBoundingClientRect();
      const frame = button.getBoundingClientRect();
      return {
        name: button.getAttribute("aria-label") ?? button.textContent ?? "",
        dino:
          svg && rect && rect.width > 0
            ? {
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
                humeur: svg.getAttribute("data-humeur"),
                hidden: svg.getAttribute("aria-hidden"),
                display: doc.defaultView!.getComputedStyle(svg).display,
              }
            : null,
        label: { left: text.left, right: text.right, top: text.top, bottom: text.bottom },
        button: { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom },
      };
    }),
  );
}

function expectToggleHolds(toggle: Toggle) {
  // Ni libellé rogné ni dino qui déborde du bouton (le contour de 2 px et la cible agrandie
  // sont de part et d'autre du contenu)
  expect(toggle.label.left, toggle.name).toBeGreaterThanOrEqual(toggle.button.left);
  expect(toggle.label.right, toggle.name).toBeLessThanOrEqual(toggle.button.right);
  if (!toggle.dino) return;
  expect(toggle.dino.hidden, toggle.name).toBe("true");
  expect(toggle.dino.right, toggle.name).toBeLessThanOrEqual(toggle.label.left);
  expect(toggle.dino.left, toggle.name).toBeGreaterThanOrEqual(toggle.button.left);
  const middle = (toggle.button.top + toggle.button.bottom) / 2;
  expect((toggle.dino.top + toggle.dino.bottom) / 2, toggle.name).toBeCloseTo(middle, 0);
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      });

      test("vue jour: un dino devant la date et dans chaque bouton de classe", async ({ page }) => {
        await open(page, "day");
        await expect(title(page)).toHaveText("mercredi 9 décembre");
        const [head] = await heads(page, "header div:has(> svg[data-emplacement='title'])");
        expect(head!.text).toBe("mercredi 9 décembre");
        expectBeforeName(head!, "titre");
        // Jour courant: l'humeur du jour (Partiel Cryptographie)
        expect(head!.dino!.humeur).toBe("inquiet");
        const all = await toggleBoxes(toggles(page));
        expect(all).toHaveLength(2);
        for (const toggle of all) {
          expect(toggle.dino, toggle.name).not.toBeNull();
          expect(toggle.dino!.humeur).toBe("content");
          expectToggleHolds(toggle);
        }
        // Un autre jour: dino content
        await page.getByRole("button", { name: "Jour suivant" }).click();
        await expect(title(page)).toHaveText("jeudi 10 décembre");
        const [next] = await heads(page, "header div:has(> svg[data-emplacement='title'])");
        expect(next!.dino!.humeur).toBe("content");
        expectBeforeName(next!, "jeudi");
      });

      test("vue semaine: un dino devant chaque jour et dans chacun de ses boutons de classe", async ({
        page,
      }) => {
        await open(page, "week");
        const days = await heads(page, WEEK_HEADS);
        expect(days.map((day) => day.text)).toEqual([
          "Lundi 7",
          "Mardi 8",
          "Mercredi 9",
          "Jeudi 10",
          "Vendredi 11",
          "Samedi 12",
        ]);
        for (const day of days) {
          expectBeforeName(day, day.text);
          expect(day.dino!.humeur, day.text).toBe(
            day.text === "Mercredi 9" ? "inquiet" : "content",
          );
        }
        const all = await toggleBoxes(toggles(page));
        expect(all).toHaveLength(12);
        for (const toggle of all) {
          expectToggleHolds(toggle);
          expect(toggle.dino?.humeur ?? "content", toggle.name).toBe("content");
        }
        // Le dino loge dans la tête quand elle est assez large pour lui: ici toujours.
        expect(all.filter((toggle) => toggle.dino)).toHaveLength(12);
      });

      test("filtre de classe: le bouton grisé s'endort, l'autre reste content", async ({
        page,
      }) => {
        await open(page, "week");
        await page.getByRole("button", { name: "Afficher seulement Dev" }).first().click();
        await settled(page);
        const all = await toggleBoxes(toggles(page));
        // Jours où le filtre a un sens: Dev seul; les autres montrent les deux classes (D048).
        const mood = new Set(all.flatMap((t) => (t.dino ? [t.dino.humeur] : [])));
        expect(mood).toEqual(new Set(["content", "endormi"]));
        for (const toggle of all) {
          expectToggleHolds(toggle);
          const hidden = toggle.name.includes("Cyber") && !toggle.name.includes("indisponible");
          if (hidden && toggle.dino) expect(toggle.dino.humeur, toggle.name).toBe("endormi");
        }
      });
    });
  }
}

test("panneau ouvert à 64rem, le dino d'un jour rétrécit avec son nom et s'efface avant qu'il soit abrégé", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "format fixé par le test");
  await page.setViewportSize(formats.moyen);
  await open(page, "week");
  await page
    .getByRole("button", { name: /^Cyber, Réseaux avancés/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await settled(page);
  const days = await heads(page, WEEK_HEADS);
  expect(days).toHaveLength(6);
  const full = ["Lundi 7", "Mardi 8", "Mercredi 9", "Jeudi 10", "Vendredi 11", "Samedi 12"];
  for (const [i, day] of days.entries()) {
    const abbreviated = day.text !== full[i];
    // Abrégé: le dino est parti avant; sinon il est devant le nom, dans la place de la tête.
    if (abbreviated) expect(day.dino, day.text).toBeNull();
    else if (day.dino) expectBeforeName(day, day.text);
    expect(day.label.right, day.text).toBeLessThanOrEqual(day.room.right + 0.5);
  }
  // Les noms qui tiennent n'ont pas été abrégés pour faire place à un dino.
  expect(days.some((day) => day.dino === null && day.text === full[days.indexOf(day)])).toBe(true);
  for (const toggle of await toggleBoxes(toggles(page))) expectToggleHolds(toggle);
});

test("mobile 320x568: la date garde sa forme et le dino s'efface avant elle", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "format fixé par le test");
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, "day");
  await expect(title(page)).toHaveText(/mercredi 9 décembre|mer\. 9 décembre/);
  const [head] = await heads(page, "header div:has(> h1)");
  expect(head!.label.right).toBeLessThanOrEqual(head!.room.right + 0.5);
  if (head!.dino) expectBeforeName(head!, "320");
  for (const toggle of await toggleBoxes(toggles(page))) expectToggleHolds(toggle);
  // Même filtré: la tête grisée porte son dino endormi, le libellé tient entier.
  await page.getByRole("button", { name: "Afficher seulement Cyber" }).click();
  await settled(page);
  const filtered = await toggleBoxes(toggles(page));
  for (const toggle of filtered) expectToggleHolds(toggle);
  expect(filtered.map((toggle) => toggle.dino?.humeur)).toEqual(["content", "endormi"]);
});
