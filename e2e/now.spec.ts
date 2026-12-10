import { expect, test, type Locator, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, passwordField, unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Réseaux avancés 8:00-10:00, Algorithmique
// avancée 9:00-10:30, Partiel Cryptographie 10:15-12:15, Bases de données 10:45-12:00.
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const marker = (page: Page) => page.getByRole("img", { name: /^Il est / });
const course = (page: Page, name: string) =>
  page.getByRole("button").filter({ has: page.getByText(name, { exact: true }) });

async function openAt(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
  // Le titre de l'écran de mot de passe est aussi un h1: attendre la page déchiffrée
  await expect(passwordField(page)).toHaveCount(0);
  await expect(title(page)).toBeVisible();
}

/**
 * Contraste des horaires d'une carte, une fois la carte composée à son opacité
 * sur le fond crème et sur ses points: on garde le pire des deux.
 */
async function timeContrast(card: Locator): Promise<number> {
  return card.evaluate((li) => {
    // tsconfig des e2e sans DOM: on passe par le document de l'élément.
    const doc = li.ownerDocument;
    const getComputedStyle = (el: typeof li) => doc.defaultView!.getComputedStyle(el);
    const rgb = (css: string) => {
      const probe = doc.createElement("span");
      probe.style.color = css;
      doc.body.append(probe);
      const [r, g, b] = getComputedStyle(probe)
        .color.match(/[\d.]+/g)!
        .map(Number);
      probe.remove();
      return [r, g, b];
    };
    const luminance = (c: number[]) => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const over = (top: number[], under: number[], alpha: number) =>
      top.map((v, i) => alpha * v + (1 - alpha) * under[i]);
    const root = getComputedStyle(doc.documentElement);
    const style = getComputedStyle(li);
    const alpha = Number(style.opacity);
    const time = [...li.querySelectorAll("span")].find((span) =>
      /^\d\d:\d\d - /.test(span.textContent ?? ""),
    )!;
    const text = rgb(getComputedStyle(time).color);
    const surface = rgb(style.backgroundColor);
    return Math.min(
      ...["--color-fond", "--color-fond-points"].map((token) => {
        const under = rgb(root.getPropertyValue(token));
        const fg = luminance(over(text, under, alpha));
        const bg = luminance(over(surface, under, alpha));
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      }),
    );
  });
}

test("parcours 4: à 10:30, le cours en cours ressort et une ligne rose traverse les colonnes", async ({
  page,
}) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:30:00+01:00");
  const current = course(page, "Partiel Cryptographie");
  await expect(current).toHaveAttribute("aria-current", "time");
  // Examen en cours: le contour tireté de 2 px reste, l'ombre s'ajoute (design/html/Main.html).
  await expect(current).toHaveCSS("border-top-style", "dashed");
  await expect(current).toHaveCSS("border-top-width", "2px");
  await expect(current).toHaveCSS("box-shadow", /(^|, )rgb\(23, 19, 26\) 3px 3px 0px 0px$/);
  await expect(page.locator('[aria-current="time"]')).toHaveCount(1);

  await expect(marker(page)).toHaveAccessibleName("Il est 10:30");
  await expect(marker(page)).toHaveCSS("background-color", "rgb(255, 46, 136)");
  const line = (await marker(page).boundingBox())!;
  const cyber = (await page.getByRole("region", { name: "Cyber" }).boundingBox())!;
  const dev = (await page.getByRole("region", { name: "Dev" }).boundingBox())!;
  expect(line.height).toBe(2);
  expect(line.x).toBeLessThan(cyber.x);
  expect(line.x + line.width).toBeGreaterThanOrEqual(dev.x + dev.width);
  // 10:30 tombe 150 min après le haut de l'axe, à 0.86 px par minute.
  const axisTop = (await course(page, "Réseaux avancés").boundingBox())!.y;
  expect(line.y + line.height / 2).toBeCloseTo(axisTop + 129, 0);
});

test("à 11:00, un cours ordinaire en cours a un contour de 3 px et l'ombre", async ({ page }) => {
  await openAt(page, "2026-12-09T11:00:00+01:00");
  const current = course(page, "Bases de données");
  await expect(current).toHaveAttribute("aria-current", "time");
  await expect(current).toHaveCSS("border-top-style", "solid");
  await expect(current).toHaveCSS("border-top-width", "3px");
  await expect(current).toHaveCSS("box-shadow", /(^|, )rgb\(23, 19, 26\) 3px 3px 0px 0px$/);
});

for (const scheme of ["light", "dark"] as const) {
  test(`les cours terminés sont estompés et lisibles (thème ${scheme === "light" ? "clair" : "sombre"})`, async ({
    page,
  }) => {
    await dayView(page);
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page, "2026-12-09T10:30:00+01:00");
    for (const name of ["Réseaux avancés", "Algorithmique avancée"]) {
      const past = course(page, name);
      await expect(past).toHaveCSS("opacity", "0.72");
      await expect(past).not.toHaveAttribute("aria-current");
      expect(await timeContrast(past)).toBeGreaterThanOrEqual(4.5);
    }
    await expect(course(page, "Génie logiciel")).toHaveCSS("opacity", "1");

    // La veille: tous les cours sont terminés et aucun marqueur n'apparaît.
    await page.getByRole("button", { name: "Jour précédent" }).click();
    await expect(title(page)).toHaveText("mardi 8 décembre");
    const cards = page.getByRole("region").getByRole("button");
    await expect(cards).toHaveCount(6);
    for (const card of await cards.all()) {
      await expect(card).toHaveCSS("opacity", "0.72");
      expect(await timeContrast(card)).toBeGreaterThanOrEqual(4.5);
    }
    await expect(marker(page)).toHaveCount(0);
  });
}

test("un autre jour qu'aujourd'hui n'a pas de marqueur d'heure", async ({ page }) => {
  await dayView(page);
  await openAt(page, "2026-12-09T10:30:00+01:00");
  await expect(marker(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Jour suivant" }).click();
  await expect(title(page)).toHaveText("jeudi 10 décembre");
  await expect(marker(page)).toHaveCount(0);
  await expect(page.locator('[aria-current="time"]')).toHaveCount(0);
});

for (const now of ["2026-12-09T07:45:00+01:00", "2026-12-09T20:30:00+01:00"]) {
  test(`à ${now.slice(11, 16)}, aucun marqueur n'est dessiné hors de l'axe`, async ({ page }) => {
    await openAt(page, now);
    await expect(title(page)).toHaveText(
      isWide(page) ? "Semaine du 7 au 11 décembre" : "mercredi 9 décembre",
    );
    await expectDecrypted(page);
    await expect(marker(page)).toHaveCount(0);
  });
}

test("quand une minute passe, le marqueur et le cours en cours suivent sans rechargement", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-09T10:44:00+01:00") });
  await unlock(page);
  const bases = course(page, "Bases de données");
  await expect(marker(page)).toHaveAccessibleName("Il est 10:44");
  await expect(bases).not.toHaveAttribute("aria-current");
  const before = (await marker(page).boundingBox())!.y;

  let reloaded = false;
  page.on("framenavigated", () => (reloaded = true));
  await page.clock.fastForward("01:00");

  await expect(marker(page)).toHaveAccessibleName("Il est 10:45");
  await expect(bases).toHaveAttribute("aria-current", "time");
  await expect(bases).toHaveCSS("border-top-width", "3px");
  expect((await marker(page).boundingBox())!.y).toBeGreaterThan(before);
  expect(reloaded).toBe(false);
});
