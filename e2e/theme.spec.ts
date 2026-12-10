import { expect, test, type Page } from "@playwright/test";
import { dayView, expectDecrypted, unlock } from "./unlock.ts";

// Tokens de docs/DESIGN.md attendus en thème sombre.
const ENCRE = "rgb(23, 19, 26)";
const CREME = "rgb(255, 246, 229)";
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
 * Textes visibles de la page sous 4.5:1 sur leur premier fond opaque. L'estompe des
 * cours terminés est vérifiée à part (now.spec.ts).
 */
const lowContrastTexts = (page: Page) =>
  page.locator("body *").evaluateAll((elements) => {
    // tsconfig des e2e sans DOM: on passe par le document des éléments.
    const view = elements[0]!.ownerDocument.defaultView!;
    const style = (element: (typeof elements)[number]) => view.getComputedStyle(element);
    const rgb = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (color: number[]) => {
      const [r, g, b] = color.slice(0, 3).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const background = (element: (typeof elements)[number] | null): number[] => {
      for (; element; element = element.parentElement) {
        const color = rgb(style(element).backgroundColor);
        if (color.length === 3 || color[3]! > 0.5) return color;
      }
      return [255, 255, 255];
    };
    const low: string[] = [];
    for (const element of elements) {
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === 3 && node.textContent!.trim())
        .map((node) => node.textContent!.trim())
        .join(" ");
      if (!text || !element.checkVisibility()) continue;
      const [high, dim] = [
        luminance(rgb(style(element).color)),
        luminance(background(element)),
      ].sort((a, b) => b - a);
      const ratio = (high! + 0.05) / (dim! + 0.05);
      if (ratio < 4.5) low.push(`${text} (${ratio.toFixed(2)}:1)`);
    }
    return low;
  });

for (const [scheme, fond] of [
  ["light", "#fff6e5"],
  ["dark", "#17131a"],
] as const) {
  test(`theme-color suit le thème ${scheme === "light" ? "clair" : "sombre"}, avant et après le mot de passe`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(await themeColor(page)).toEqual([fond]);
    await unlock(page);
    await expectDecrypted(page);
    expect(await themeColor(page)).toEqual([fond]);
  });
}

test("en thème sombre, la vue jour prend les tokens sombres et les dinos gardent leur contour", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await page.emulateMedia({ colorScheme: "dark" });
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);

  await expect(page.locator("#root > div")).toHaveCSS("background-color", ENCRE);
  await expect(page.locator("#root > div")).toHaveCSS("color", CREME);
  await expect(page.locator("header").first()).toHaveCSS("background-color", "rgb(36, 30, 41)");
  await expect(course(page, "Sécurité système")).toHaveCSS("background-color", "rgb(59, 49, 96)");
  await expect(course(page, "Projet web")).toHaveCSS("background-color", "rgb(74, 63, 18)");

  const strokes = await page
    .locator(`${DINOS} [stroke]`)
    .evaluateAll((shapes) =>
      shapes.map((shape) => shape.ownerDocument.defaultView!.getComputedStyle(shape).stroke),
    );
  expect(strokes).toContain(ENCRE);
  expect(strokes).not.toContain(CREME);

  expect(await lowContrastTexts(page)).toEqual([]);
  await course(page, "Projet web").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await lowContrastTexts(page)).toEqual([]);
});

test("en thème sombre, l'écran de mot de passe garde ses textes lisibles, erreur comprise", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await unlock(page, { password: "pas le bon mot de passe" });
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await lowContrastTexts(page)).toEqual([]);
});
