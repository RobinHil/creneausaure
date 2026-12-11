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

/** Horaires d'une carte, estompés avec elle quand elle est passée. */
const times = (card: Locator) => card.getByText(/^\d\d:\d\d - /);

/**
 * Contraste des horaires d'une carte sur son fond, l'un et l'autre composés à leur
 * opacité sur le fond crème et sur ses points: on garde le pire des deux.
 */
async function timeContrast(card: Locator): Promise<number> {
  return card.evaluate((button) => {
    // tsconfig des e2e sans DOM: on passe par le document de l'élément.
    const doc = button.ownerDocument;
    const getComputedStyle = (el: typeof button) => doc.defaultView!.getComputedStyle(el);
    // Couleur CSS quelconque (rgb, oklab, color-mix) ramenée en sRGB par un canevas.
    const context = doc.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const srgb = (css: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = css;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return { color: [r!, g!, b!], alpha: a! / 255 };
    };
    const luminance = (c: number[]) => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const over = (top: number[], under: number[], alpha: number) =>
      top.map((v, i) => alpha * v + (1 - alpha) * under[i]!);
    // Opacité cumulée d'un élément jusqu'à la carte comprise.
    const opacity = (element: typeof button) => {
      let alpha = 1;
      for (let node: typeof button | null = element; node; node = node.parentElement) {
        alpha *= Number(getComputedStyle(node).opacity);
        if (node === button) break;
      }
      return alpha;
    };
    const root = getComputedStyle(doc.documentElement);
    const time = [...button.querySelectorAll("span")].find((span) =>
      /^\d\d:\d\d - /.test(span.textContent ?? ""),
    )!;
    const text = srgb(getComputedStyle(time).color);
    const surface = srgb(getComputedStyle(button).backgroundColor);
    return Math.min(
      ...["--color-fond", "--color-fond-points"].map((token) => {
        const under = srgb(root.getPropertyValue(token)).color;
        const bg = over(surface.color, under, surface.alpha * opacity(button));
        const fg = over(text.color, bg, text.alpha * opacity(time));
        const [high, low] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
        return (high! + 0.05) / (low! + 0.05);
      }),
    );
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`les cours terminés sont estompés et lisibles (thème ${scheme === "light" ? "clair" : "sombre"})`, async ({
    page,
  }) => {
    await dayView(page);
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page, "2026-12-09T10:30:00+01:00");
    for (const name of ["Réseaux avancés", "Algorithmique avancée"]) {
      const past = course(page, name);
      // Texte estompé, carte pleine: l'anneau de focus garde tout son contraste.
      await expect(times(past)).toHaveCSS("opacity", "0.72");
      await expect(past).toHaveCSS("opacity", "1");
      await expect(past).not.toHaveAttribute("aria-current");
      expect(await timeContrast(past)).toBeGreaterThanOrEqual(4.5);
    }
    await expect(times(course(page, "Génie logiciel"))).toHaveCSS("opacity", "1");

    // La veille: tous les cours sont terminés et aucun marqueur n'apparaît.
    await page.getByRole("button", { name: "Jour précédent" }).click();
    await expect(title(page)).toHaveText("mardi 8 décembre");
    const cards = page.getByRole("region").getByRole("button");
    await expect(cards).toHaveCount(6);
    for (const card of await cards.all()) {
      await expect(times(card)).toHaveCSS("opacity", "0.72");
      expect(await timeContrast(card)).toBeGreaterThanOrEqual(4.5);
    }
    await expect(marker(page)).toHaveCount(0);
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`la ligne de l'heure garde son liseré encre sur les cartes (thème ${scheme === "light" ? "clair" : "sombre"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page, "2026-12-09T10:30:00+01:00");
    const line = marker(page);
    // Couleur du token résolue par le navigateur, comme celle du liseré.
    const ink = await line.evaluate((element) => {
      const doc = element.ownerDocument;
      const probe = doc.createElement("i");
      probe.style.color = "var(--color-encre)";
      doc.body.append(probe);
      const color = doc.defaultView!.getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    // 2 px de rose dans 1 px d'encre de part et d'autre (issue #111)
    for (const side of ["top", "bottom", "left", "right"]) {
      await expect(line).toHaveCSS(`border-${side}-width`, "1px");
      await expect(line).toHaveCSS(`border-${side}-color`, ink);
    }
    await expect(line).toHaveCSS("height", "4px");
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

// L'axe va jusqu'à minuit: passé minuit, c'est déjà le matin du lendemain, avant 8:00.
for (const [now, today] of [
  ["2026-12-09T07:45:00+01:00", "mercredi 9 décembre"],
  ["2026-12-10T00:15:00+01:00", "jeudi 10 décembre"],
]) {
  test(`à ${now.slice(11, 16)}, aucun marqueur n'est dessiné hors de l'axe`, async ({ page }) => {
    await openAt(page, now);
    await expect(title(page)).toHaveText(isWide(page) ? "Semaine du 7 au 11 décembre" : today);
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
