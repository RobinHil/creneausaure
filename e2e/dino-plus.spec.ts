import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, expectDecrypted, settled, unlock } from "./unlock.ts";

// Réglage Dino+ (#158, D062, #174, D063, #186, D067): désactivé, la page ne garde que les dinos des
// cartes de cours, des pastilles horaires des créneaux libres, des têtes du calendrier (nom du jour
// et boutons de classe) et du détail ouvert, avec ceux de l'en-tête, du bandeau et de l'état vide.
// Démonstration, mercredi 9 décembre 10:00.
const NOW = "2026-12-09T10:00:00+01:00";
const DINOS = 'svg[aria-hidden="true"]:not([viewBox="0 0 24 24"])';

const formats = {
  large: { width: 1440, height: 900 },
  tablette: { width: 820, height: 1180 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
};

const settingsButton = (page: Page) => page.getByRole("button", { name: "Réglages" });
const toggle = (page: Page) => page.getByRole("switch", { name: "Dino+" });

/** Emplacement des dinos que Dino+ retire (les têtes et le détail restent, D063, D067), par la clé posée sur le dino (`data-emplacement`). */
const PLUS = /^(margin-|spot:|now$)/;
const GROUPS = {
  marges: /^margin-/,
  places: /^spot:/,
  tetes: /^(head:|title$)/,
  classes: /^class-/,
  marqueur: /^now$/,
  detail: /^(detail|room)$/,
  pastilles: /^pill:/,
  cartes: /^\d{4}-\d{2}-\d{2}\//,
};

async function open(page: Page, view: "day" | "week", plus?: "off") {
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript(
    ([key, value, off]) => {
      localStorage.setItem(key!, value!);
      if (off && !sessionStorage.getItem("dino-plus-init")) {
        localStorage.setItem("creneausaure.dinoplus", off);
        sessionStorage.setItem("dino-plus-init", "1");
      }
    },
    [VIEW_KEY, view, plus ?? ""],
  );
  await unlock(page);
  await expectDecrypted(page);
  await settled(page);
}

/** Dinos montés, par clé d'emplacement: espèce et sens. */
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

const count = (slots: Record<string, string>, pattern: RegExp) =>
  Object.keys(slots).filter((slot) => pattern.test(slot)).length;

/** Textes de la page et boîte de chaque carte: rien de cela ne bouge avec Dino+. */
function layout(page: Page) {
  return page.getByRole("main").evaluate((main) => {
    const boxes = [...main.querySelectorAll("li > button")].map((card) => {
      const rect = card.getBoundingClientRect();
      return [rect.left, rect.top, rect.width, rect.height].map(Math.round).join(",");
    });
    const pills = [...main.querySelectorAll("ul[aria-label='Créneaux libres communs'] *")]
      .filter((el) => el.children.length === 0)
      .map((el) => el.textContent);
    return { text: (main as unknown as { innerText: string }).innerText, boxes, pills };
  });
}

const openCard = (page: Page) =>
  page.getByRole("main").getByRole("listitem").getByRole("button").first().click();
const dialog = (page: Page) => page.getByRole("dialog", { name: /.+/ }).first();

/** Boîte de chaque dino du détail (pastille de classe, place sous le panneau), par clé d'emplacement. */
function detailBoxes(page: Page): Promise<Record<string, string>> {
  return page.locator(`${DINOS}[data-emplacement]`).evaluateAll((svgs) =>
    Object.fromEntries(
      svgs
        .filter((svg) => /^(detail|room)$/.test(svg.getAttribute("data-emplacement")!))
        .map((svg) => {
          const rect = svg.getBoundingClientRect();
          return [
            svg.getAttribute("data-emplacement")!,
            [rect.left, rect.top, rect.width, rect.height].map((n) => n.toFixed(1)).join(","),
          ];
        }),
    ),
  );
}

async function setPlus(page: Page, on: boolean) {
  await settingsButton(page).click();
  await expect(toggle(page)).toBeVisible();
  if ((await toggle(page).isChecked()) !== on)
    await page
      .locator("label")
      .filter({ has: toggle(page) })
      .click();
  await expect(toggle(page)).toBeChecked({ checked: on });
  await page.keyboard.press("Escape");
  // Éteint, les dinos de Dino+ ont fini de s'effacer et ont quitté la page.
  if (!on) await expect.poll(() => page.locator("[data-plus]").count()).toBe(0);
}

for (const [name, size] of Object.entries(formats)) {
  for (const [view, scheme] of [
    ["day", "light"],
    ["week", "light"],
    ["day", "dark"],
    ["week", "dark"],
  ] as const) {
    test(`${name}, vue ${view === "day" ? "jour" : "semaine"}, thème ${scheme === "light" ? "clair" : "sombre"}: Dino+ désactivé ne laisse que les dinos des cartes, des pastilles et des têtes`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, view);
      const on = await bySlot(page);
      const layoutOn = await layout(page);
      // Activé, tout y est: places libres, têtes de jours et de classes, et les dinos de toujours.
      expect(count(on, GROUPS.places), "places").toBeGreaterThan(0);
      expect(count(on, GROUPS.tetes), "têtes").toBeGreaterThan(0);
      expect(count(on, GROUPS.classes), "classes").toBeGreaterThan(0);
      expect(count(on, GROUPS.pastilles), "pastilles").toBeGreaterThan(0);
      expect(count(on, GROUPS.cartes), "cartes").toBeGreaterThan(0);

      await setPlus(page, false);
      await expect.poll(() => page.locator("[data-plus]").count()).toBe(0);
      const off = await bySlot(page);
      // Plus aucun dino de Dino+, mais ceux des têtes (nom du jour, boutons de classe) restent.
      expect(Object.keys(off).filter((slot) => PLUS.test(slot))).toEqual([]);
      expect(count(off, GROUPS.tetes), "têtes").toBe(count(on, GROUPS.tetes));
      expect(count(off, GROUPS.classes), "classes").toBe(count(on, GROUPS.classes));
      expect(count(off, GROUPS.tetes), "têtes restantes").toBeGreaterThan(0);
      expect(count(off, GROUPS.classes), "classes restantes").toBeGreaterThan(0);
      // Chaque dino qui reste garde son espèce et son sens.
      const kept = Object.fromEntries(Object.entries(on).filter(([slot]) => !PLUS.test(slot)));
      expect(off).toEqual(kept);
      // Ni texte ni boîte de carte ou d'étiquette ne bouge: seuls les ornements en moins.
      const layoutOff = await layout(page);
      expect(layoutOff.boxes).toEqual(layoutOn.boxes);
      expect(layoutOff.pills).toEqual(layoutOn.pills);
      // Seule l'heure que le dino du marqueur couvrait peut reparaître (HourAxis).
      const lines = (text: string) => text.split("\n").filter((line) => !/^\d{1,2}:00$/.test(line));
      expect(lines(layoutOff.text)).toEqual(lines(layoutOn.text));

      // Réactivé, les dinos reviennent avec la même espèce et le même sens.
      await setPlus(page, true);
      await expect.poll(async () => bySlot(page)).toEqual(on);
      expect(await layout(page)).toEqual(layoutOn);
    });
  }
}

test("le choix est mémorisé: désactivé, la page s'ouvre sans dino de Dino+, sans flash", async ({
  page,
}) => {
  await page.setViewportSize(formats.large);
  await open(page, "week", "off");
  expect(Object.keys(await bySlot(page)).filter((slot) => PLUS.test(slot))).toEqual([]);
  await settingsButton(page).click();
  await expect(toggle(page)).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem("creneausaure.dinoplus"))).toBe("off");
  // Rouverte, la page garde le choix; le rallumer ajoute les dinos sans toucher aux autres.
  await unlock(page);
  await expectDecrypted(page);
  await settled(page);
  const before = await bySlot(page);
  expect(Object.keys(before).filter((slot) => PLUS.test(slot))).toEqual([]);
  await setPlus(page, true);
  await expect.poll(async () => count(await bySlot(page), GROUPS.places)).toBeGreaterThan(0);
  const after = await bySlot(page);
  for (const [slot, look] of Object.entries(before)) expect(after[slot]).toBe(look);
});

test("le marqueur de l'heure suit Dino+, la marque et l'état vide restent", async ({ page }) => {
  await page.setViewportSize(formats["mobile portrait"]);
  await open(page, "day");
  const header = page.locator('svg[data-emplacement="header"]');
  await expect(header).toHaveCount(1);
  await expect.poll(async () => count(await bySlot(page), GROUPS.marqueur)).toBe(1);
  await setPlus(page, false);
  expect(count(await bySlot(page), GROUPS.marqueur)).toBe(0);
  await expect(header).toHaveCount(1);
  // Jour sans cours (dimanche): l'état vide garde son dino.
  const title = page.getByRole("heading", { level: 1 });
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText("dimanche 13 décembre");
  await settled(page);
  await expect(page.locator('svg[data-emplacement="empty"]')).toHaveCount(1);
});

for (const [name, size] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test(`${name}, thème ${scheme === "light" ? "clair" : "sombre"}: le détail garde ses deux dinos, Dino+ désactivé`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, "day");
      await openCard(page);
      await expect(dialog(page)).toBeVisible();
      await expect.poll(async () => count(await bySlot(page), GROUPS.detail)).toBe(2);
      await settled(page);
      const on = await bySlot(page);
      const boxesOn = await detailBoxes(page);
      expect(Object.keys(boxesOn).sort()).toEqual(["detail", "room"]);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: /.+/ })).toHaveCount(0);

      await setPlus(page, false);
      await openCard(page);
      await expect(dialog(page)).toBeVisible();
      await settled(page);
      const off = await bySlot(page);
      // Éteint, le détail garde ses deux dinos, de même espèce et de même sens (D055, D050), à la
      // même place, et rien d'autre de Dino+ ne reparaît.
      expect(count(off, GROUPS.detail), "dinos du détail").toBe(2);
      expect(off.detail).toBe(on.detail);
      expect(off.room).toBe(on.room);
      expect(await detailBoxes(page)).toEqual(boxesOn);
      expect(Object.keys(off).filter((slot) => PLUS.test(slot))).toEqual([]);
      expect(await page.locator("[data-plus]").count()).toBe(0);
      const kept = Object.fromEntries(Object.entries(on).filter(([slot]) => !PLUS.test(slot)));
      expect(off).toEqual(kept);

      // Rallumé détail fermé, puis rouvert: rien ne change non plus.
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: /.+/ })).toHaveCount(0);
      await setPlus(page, true);
      await openCard(page);
      await expect(dialog(page)).toBeVisible();
      await settled(page);
      const back = await bySlot(page);
      expect(back.detail).toBe(on.detail);
      expect(back.room).toBe(on.room);
      expect(await detailBoxes(page)).toEqual(boxesOn);
    });
  }
}

test("le fondu a lieu avant le départ des dinos, sans mouvement réduit; immédiat avec", async ({
  page,
}) => {
  await page.setViewportSize(formats.large);
  await open(page, "week");
  type Watched = { seen: (string | null)[] };
  const record = () =>
    page.locator("html").evaluate((root) => {
      const doc = root.ownerDocument;
      const seen: (string | null)[] = [];
      new doc.defaultView!.MutationObserver(() => {
        const phase = doc.querySelector("[data-dino-plus]")?.getAttribute("data-dino-plus");
        if (seen.at(-1) !== (phase ?? null)) seen.push(phase ?? null);
      }).observe(root, { attributes: true, subtree: true, attributeFilter: ["data-dino-plus"] });
      (root as unknown as Watched).seen = seen;
    });
  const seen = () => page.locator("html").evaluate((root) => (root as unknown as Watched).seen);
  await record();
  await settingsButton(page).click();
  await page
    .locator("label")
    .filter({ has: toggle(page) })
    .click();
  await expect.poll(() => page.locator("[data-plus]").count()).toBe(0);
  expect(await seen()).toEqual(["out", null]);
  await page
    .locator("label")
    .filter({ has: toggle(page) })
    .click();
  await expect.poll(async () => (await seen()).length).toBe(4);
  expect(await seen()).toEqual(["out", null, "in", null]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .locator("label")
    .filter({ has: toggle(page) })
    .click();
  await expect(toggle(page)).not.toBeChecked();
  await expect.poll(() => page.locator("[data-plus]").count()).toBe(0);
  expect(await seen()).toEqual(["out", null, "in", null]);
});

test("le menu Réglages avec Dino+ passe axe", async ({ page }) => {
  await page.setViewportSize(formats.large);
  await open(page, "day");
  await settingsButton(page).click();
  await expect(toggle(page)).toBeChecked();
  const row = page.locator("label").filter({ has: toggle(page) });
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const { violations } = await new AxeBuilder({ page })
    .include("[popover]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
    .disableRules(["target-size"])
    .analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
