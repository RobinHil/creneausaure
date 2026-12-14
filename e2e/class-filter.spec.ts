import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, expectDecrypted, passwordField, settled, unlock } from "./unlock.ts";

// Filtre de classe des têtes de colonnes (#71, D048), sur la démonstration du mercredi 9
// décembre: Partiel Cryptographie (cyber, examen), deux créneaux libres communs.
const NOW = "2026-12-09T10:00:00+01:00";
const CLASS_KEY = "creneausaure.classe";

const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

const toggle = (page: Page, label: "Cyber" | "Dev") =>
  page.getByRole("button", { name: `Afficher seulement ${label}`, exact: true });
const bands = (page: Page) => page.getByRole("list", { name: "Créneaux libres communs" });
/** Colonnes de cartes: une par classe affichée en vue jour, par classe et par jour en vue semaine. */
const columns = (page: Page) => page.locator("main ol");

async function open(page: Page, view: "day" | "week", { remember = false } = {}) {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [VIEW_KEY, view]);
  await page.clock.setFixedTime(new Date(NOW));
  await unlock(page, { remember });
  await expectDecrypted(page);
}

/**
 * Chaque colonne de cartes prend toute la largeur de sa grille (le jour, en vue semaine);
 * aucune tête ne déborde de son bouton ni ne coupe son libellé.
 */
async function layout(page: Page) {
  return page.locator("main").evaluate((main) => {
    const lists = [...main.querySelectorAll("ol")].map((list) => {
      // Vue jour: la colonne est la section qui porte la liste; vue semaine: la liste.
      const column = list.parentElement!.tagName === "SECTION" ? list.parentElement! : list;
      const grid = column.parentElement!.getBoundingClientRect();
      return Math.abs(column.getBoundingClientRect().width - grid.width);
    });
    // Libellé visible entier dans le contour de son bouton (la cible de 44 px, un
    // pseudo-élément, peut en déborder).
    const heads = [...main.querySelectorAll("[aria-pressed]")].map((b) => {
      const box = b.getBoundingClientRect();
      const label = [...b.querySelectorAll(":scope > span")].find((s) => s.textContent)!;
      const text = label.getBoundingClientRect();
      return {
        clipped: text.left < box.left + 2 || text.right > box.right - 2,
        height: box.height,
      };
    });
    return { lists, heads };
  });
}

/** Chaque tête répond à un tap à 21.5 px de son centre, en haut et en bas: cible de 44 px. */
function targetReach(page: Page) {
  return page.locator("main [aria-pressed]").evaluateAll((buttons) =>
    buttons.flatMap((b) => {
      b.scrollIntoView({ block: "center", inline: "center" });
      const box = b.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return [-21.5, 21.5].map((dy) => {
        const hit = b.ownerDocument.elementFromPoint(x, y + dy);
        return hit !== null && b.contains(hit);
      });
    }),
  );
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      });

      for (const view of ["day", "week"] as const) {
        test(`vue ${view === "day" ? "jour" : "semaine"}: chaque filtre ne garde qu'une classe, sur toute la largeur`, async ({
          page,
        }) => {
          await open(page, view);
          const both = await columns(page).count();
          // Semaine du 7 décembre: samedi 12, cours cyber seulement.
          expect(both).toBe(view === "day" ? 2 : 12);
          await expect(bands(page).first()).toBeAttached();

          for (const [label, other] of [
            ["Cyber", "Dev"],
            ["Dev", "Cyber"],
          ] as const) {
            await toggle(page, label).first().click();
            await settled(page);
            await expect(toggle(page, label).first()).toHaveAttribute("aria-pressed", "true");
            await expect(toggle(page, other).first()).toHaveAttribute("aria-pressed", "false");
            // Une colonne par jour, de toute la largeur du jour ou de la vue, sans bande libre.
            // Dev seul n'a pas cours le samedi: la semaine s'arrête au vendredi.
            await expect(columns(page)).toHaveCount(view === "day" ? 1 : label === "Cyber" ? 6 : 5);
            if (view === "day") {
              await expect(page.getByRole("region", { name: label })).toBeVisible();
              await expect(page.getByRole("region", { name: other })).toHaveCount(0);
            } else {
              for (const list of await columns(page).all()) {
                await expect(list).toHaveAccessibleName(label);
              }
            }
            await expect(bands(page)).toHaveCount(0);
            const { lists, heads } = await layout(page);
            for (const gap of lists) expect(gap).toBeLessThan(1);
            for (const head of heads) expect(head.clipped).toBe(false);
            for (const head of heads) expect(head.height).toBe(view === "day" ? 44 : 28);
            // Pastille de 28 px en vue semaine: sa cible déborde à 44 px, contour compris.
            if (view === "week") {
              for (const reach of await targetReach(page)) expect(reach).toBe(true);
            }
            // Têtes en tirets ou inversées (jour courant): contrastes et noms audités par axe.
            const { violations } = await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
              .analyze();
            expect(
              violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
            ).toEqual([]);
            const overflow = await page
              .locator("html")
              .evaluate((root) => root.scrollWidth - root.clientWidth);
            expect(overflow).toBe(0);
          }

          // Retoucher la classe seule rend les deux.
          await toggle(page, "Dev").first().click();
          await settled(page);
          await expect(columns(page)).toHaveCount(both);
          await expect(toggle(page, "Dev").first()).toHaveAttribute("aria-pressed", "false");
          await expect(bands(page).first()).toBeAttached();
        });
      }

      test("jour sans objet: têtes grisées et inertes, filtre mémorisé gardé, sans saut", async ({
        page,
      }) => {
        await open(page, "day");
        // Dimanche 13: aucune des deux classes n'a cours.
        await goToSunday(page);
        const plain = await boxes(page);
        await expectUseless(page, "aucun cours ce jour");
        // Même gabarit avec un filtre mémorisé sur un jour sans objet: pas de saut.
        expect(await boxes(page)).toEqual(plain);
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(violations).toEqual([]);
        const overflow = await page
          .locator("html")
          .evaluate((root) => root.scrollWidth - root.clientWidth);
        expect(overflow).toBe(0);

        // Cyber choisi un jour qui diffère: grisé le dimanche, de retour le lundi, sans saut.
        await page.getByRole("button", { name: "Jour suivant" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toContainText("lundi 14");
        await toggle(page, "Cyber").click();
        await expect(toggle(page, "Cyber")).toHaveAttribute("aria-pressed", "true");
        await page.getByRole("button", { name: "Jour précédent" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toContainText("dimanche 13");
        await expectUseless(page, "aucun cours ce jour");
        expect(await boxes(page)).toEqual(plain);
        expect(await page.evaluate((key) => localStorage.getItem(key), CLASS_KEY)).toBe("cyber");
        await page.getByRole("button", { name: "Jour suivant" }).click();
        await expect(toggle(page, "Cyber")).toHaveAttribute("aria-pressed", "true");
        await expect(page.getByRole("region", { name: "Dev" })).toHaveCount(0);
      });
    });
  }
}

/** Pastilles du jour sans objet: aria-disabled, nom qui dit pourquoi, aucun effet. */
async function expectUseless(page: Page, why: string) {
  for (const label of ["Cyber", "Dev"]) {
    const head = page.getByRole("button", { name: `${label}, filtre indisponible: ${why}` });
    await expect(head).toHaveAttribute("aria-disabled", "true");
    await expect(head).toHaveAttribute("aria-pressed", "false");
    expect(
      await head.evaluate((el) => el.ownerDocument.defaultView!.getComputedStyle(el).cursor),
    ).toBe("default");
    // Toucher, Entrée et Espace n'ont aucun effet; la pastille garde le focus clavier.
    await head.click({ force: true });
    await head.focus();
    await expect(head).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(head).toHaveAttribute("aria-pressed", "false");
    expect(
      await head.evaluate((el) => el.ownerDocument.defaultView!.getComputedStyle(el).borderStyle),
    ).toBe("dashed");
  }
}

/** Boîtes des têtes de classes, pour comparer deux états. */
function boxes(page: Page) {
  return page.locator("main [aria-pressed]").evaluateAll((heads) =>
    heads.map((head) => {
      const { x, y, width, height } = head.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
}

async function goToSunday(page: Page) {
  const heading = page.getByRole("heading", { level: 1 });
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Jour suivant" }).click();
    await expect(heading).toContainText(
      ["jeudi 10", "vendredi 11", "samedi 12", "dimanche 13"][i]!,
    );
  }
}

test("vue jour: l'état filtré se lit dans les têtes, et l'humeur ne suit que la classe affichée", async ({
  page,
}) => {
  await open(page, "day");
  // Dino d'en-tête, sous 64rem (au-delà, le logo fixe en tient lieu).
  const header = page.locator('header svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])');
  await toggle(page, "Cyber").click();
  await expect(toggle(page, "Cyber")).toContainText("Cyber seul");
  await expect(toggle(page, "Dev")).toHaveText(/ Dev( masqué)?$/);
  // Mercredi 9: l'examen est cyber; Dev seul n'a que des cours, le dino n'est plus inquiet.
  const narrow = page.viewportSize()!.width < 1024;
  const worried = narrow ? await header.innerHTML() : "";
  await toggle(page, "Dev").click();
  await expect(toggle(page, "Dev")).toContainText("Dev seul");
  if (narrow) expect(await header.innerHTML()).not.toBe(worried);
});

test("le filtre se bascule au clavier et le focus reste sur la tête, pendant un fondu", async ({
  page,
}) => {
  // Fondus lancés par la Web Animations API, relevés au passage.
  await page.addInitScript({
    content: `
      const animate = Element.prototype.animate;
      window.fades = [];
      Element.prototype.animate = function (keyframes, options) {
        if (keyframes && "opacity" in keyframes) window.fades.push(JSON.stringify(keyframes));
        return animate.call(this, keyframes, options);
      };
    `,
  });
  await open(page, "day");
  const fades = () => page.evaluate<string[]>("window.fades");
  await toggle(page, "Dev").focus();
  await page.keyboard.press("Space");
  await expect(toggle(page, "Dev")).toHaveAttribute("aria-pressed", "true");
  await expect(toggle(page, "Dev")).toBeFocused();
  // Le contenu sous les têtes arrive en fondu d'opacité, sans remonter la vue.
  await expect.poll(fades).toEqual([JSON.stringify({ opacity: [0, 1] })]);
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(toggle(page, "Dev")).toHaveAttribute("aria-pressed", "false");
  await expect(toggle(page, "Dev")).toBeFocused();
  await expect(page.getByRole("region", { name: "Cyber" })).toBeVisible();
  await expect.poll(async () => (await fades()).length).toBe(2);
});

test("le filtre choisi est restauré à la réouverture; une valeur inconnue rend les deux classes", async ({
  page,
}) => {
  await open(page, "day", { remember: true });
  await toggle(page, "Dev").click();
  expect(await page.evaluate((key) => localStorage.getItem(key), CLASS_KEY)).toBe("dev");
  await page.reload();
  await expectDecrypted(page);
  await expect(passwordField(page)).toHaveCount(0);
  await expect(toggle(page, "Dev")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Cyber" })).toHaveCount(0);

  await page.evaluate((key) => localStorage.setItem(key, "sre"), CLASS_KEY);
  await page.reload();
  await expectDecrypted(page);
  await expect(toggle(page, "Cyber")).toHaveAttribute("aria-pressed", "false");
  await expect(toggle(page, "Dev")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("region", { name: "Cyber" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dev" })).toBeVisible();
});
