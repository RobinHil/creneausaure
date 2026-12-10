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
 * Contrastes de la page sur le premier fond opaque: textes visibles sous 4.5:1, contrôles
 * dont ni le contour ni le fond ne se détachent à 3:1 de ce qui les entoure, anneau de
 * focus sous 3:1. Contour, fond et anneau sont composés à l'opacité du contrôle; le
 * texte des cours estompés est vérifié à part (now.spec.ts).
 */
const weakContrasts = async (page: Page) => {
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
    const rgb = (color: string) => {
      if (!/^rgba?\(/.test(color)) weak.push(`couleur non lue: ${color}`);
      return (color.match(/[\d.]+/g) ?? []).map(Number);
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
    const opaque = (color: number[]) => color.length === 3 || color[3]! > 0.5;
    const background = (element: Element | null): number[] => {
      for (; element; element = element.parentElement) {
        const color = rgb(style(element).backgroundColor);
        if (opaque(color)) return color;
      }
      return [255, 255, 255];
    };
    // Couleur composée sur le fond à l'opacité cumulée de l'élément et de ses parents.
    const faded = (color: number[], under: number[], element: Element) => {
      let alpha = color.length === 4 ? color[3]! : 1;
      for (let node: Element | null = element; node; node = node.parentElement) {
        alpha *= Number(style(node).opacity);
      }
      return color.slice(0, 3).map((v, i) => alpha * v + (1 - alpha) * under[i]!);
    };
    const label = (element: Element) =>
      element.getAttribute("aria-label") ?? element.textContent!.trim().slice(0, 40);

    for (const element of elements) {
      if (!element.checkVisibility()) continue;
      const css = style(element);
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === 3 && node.textContent!.trim())
        .map((node) => node.textContent!.trim())
        .join(" ");
      if (text) {
        const value = ratio(rgb(css.color), background(element));
        if (value < 4.5) weak.push(`texte ${text} (${value.toFixed(2)}:1)`);
      }
      // Case à cocher native, dessinée par le navigateur avec accent-color
      if (!element.matches('button, input:not([type="checkbox"]), select, a[href]')) continue;
      const around = background(element.parentElement);
      // Segment d'une pastille (vue, semaine): le contour est celui du groupe.
      const box = element.parentElement!.matches('[role="group"]')
        ? element.parentElement!
        : element;
      const boxCss = style(box);
      const boxAround = background(box.parentElement);
      const own = rgb(boxCss.backgroundColor);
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
      const focused = style(element);
      const value = ratio(faded(rgb(focused.outlineColor), around, element), around);
      if (
        !element.matches(":focus-visible") ||
        focused.outlineStyle === "none" ||
        parseFloat(focused.outlineWidth) === 0 ||
        value < 3
      ) {
        weak.push(`focus ${label(element)} (${value.toFixed(2)}:1)`);
      }
    }
    return weak;
  });
};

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

  expect(await weakContrasts(page)).toEqual([]);
  await course(page, "Projet web").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await weakContrasts(page)).toEqual([]);
});

test("en thème sombre, l'écran de mot de passe garde ses textes et contrôles lisibles, erreur comprise", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await unlock(page, { password: "pas le bon mot de passe" });
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await weakContrasts(page)).toEqual([]);
});
