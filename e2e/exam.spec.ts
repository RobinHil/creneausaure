import { expect, test, type Page } from "@playwright/test";
import { VIEW_KEY, isWide, passwordField, settled, unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Partiel Cryptographie est le seul examen du jour; le
// jeudi 10 a QCM Bases de données et Réseaux avancés en TP noté. Jeudi 17: RATTRAPAGES
// (dev, 18:00-20:00) et Soutenance de stage (dev, 18:30-19:00) parallèles, QCM Forensique
// (cyber, 30 minutes), Revue d'architecture (cyber, TD noté en distanciel) et Conférence
// cybersécurité, commune aux deux classes; lundi 14, Soutenance projet sécurité; vendredi 18,
// Quiz OWASP dans une voie étroite de 30 minutes.
async function openAt(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
}

const RED = { light: "rgb(209, 16, 31)", dark: "rgb(255, 163, 163)" };
const LABEL_TEXT = { light: "rgb(255, 253, 248)", dark: "rgb(23, 19, 26)" };

test("un examen a un contour tireté rouge de 2 px et son étiquette en haut", async ({ page }) => {
  await openAt(page, "2026-12-09T09:00:00+01:00");
  // Vue semaine: le QCM Bases de données et le TP noté du jeudi 10 aussi.
  await expect(page.locator("main li > button.border-dashed")).toHaveCount(isWide(page) ? 3 : 1);
  const exam = page.getByRole("button", { name: /^Cyber, Partiel, Partiel Cryptographie/ });
  await expect(exam).toHaveAccessibleName(
    "Cyber, Partiel, Partiel Cryptographie, 10:15 - 12:15, Amphi 4",
  );
  for (const side of ["top", "right", "bottom", "left"]) {
    await expect(exam).toHaveCSS(`border-${side}-style`, "dashed");
    await expect(exam).toHaveCSS(`border-${side}-width`, "2px");
    await expect(exam).toHaveCSS(`border-${side}-color`, RED.light);
  }

  const badge = exam.getByText("Partiel", { exact: true });
  await expect(badge).toBeVisible();
  await expect(badge).toHaveCSS("background-color", RED.light);
  await expect(badge).toHaveCSS("color", LABEL_TEXT.light);
  const badgeBox = (await badge.boundingBox())!;
  const titleBox = (await exam.getByText("Partiel Cryptographie", { exact: true }).boundingBox())!;
  expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(titleBox.y);
});

test("un cours ordinaire garde son contour plein sans étiquette", async ({ page }) => {
  await openAt(page, "2026-12-09T09:00:00+01:00");
  const course = page.getByRole("button", { name: /^Cyber, Réseaux avancés, 08:00/ });
  await expect(course).toHaveCSS("border-top-style", "solid");
  await expect(course.locator(".bg-examen")).toHaveCount(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`un examen passé reste estompé sans pâlir son étiquette (thème ${scheme === "light" ? "clair" : "sombre"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page, "2026-12-09T13:00:00+01:00");
    const exam = page.getByRole("button", { name: /^Cyber, Partiel, Partiel Cryptographie/ });
    await expect(exam.getByText("Partiel Cryptographie", { exact: true })).toHaveCSS(
      "opacity",
      "0.72",
    );
    await expect(exam.getByText("10:15 - 12:15", { exact: true })).toHaveCSS("opacity", "0.72");
    await expect(exam).toHaveCSS("opacity", "1");
    const badge = exam.getByText("Partiel", { exact: true });
    await expect(badge).toHaveCSS("opacity", "1");
    await expect(badge).toHaveCSS("background-color", RED[scheme]);
    await expect(badge).toHaveCSS("color", LABEL_TEXT[scheme]);
    await expect(exam).toHaveCSS("border-top-style", "dashed");
    await expect(exam).toHaveCSS("border-top-color", RED[scheme]);
  });
}

test("le détail explique l'examen et le cours commun", async ({ page }) => {
  await openAt(page, "2026-12-17T08:00:00+01:00");
  await page.getByRole("button", { name: /^Dev, Rattrapage, RATTRAPAGES/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Rattrapage", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Épreuve, d'après l'intitulé", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Jeudi 17 décembre, 18:00 - 20:00 (2 h)")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  const shared = page.getByRole("button", {
    name: "Cyber, Conférence cybersécurité, 12:00 - 13:30, Amphi 1, cours commun avec Dev",
  });
  await shared.click();
  await expect(dialog.getByText("Cours commun avec Dev", { exact: true })).toBeVisible();
});

// Exigence transverse de M4, plus 320 px, largeur minimale de la page.
const formats = {
  large: { width: 1440, height: 900 },
  moyen: { width: 1024, height: 768 },
  "mobile portrait": { width: 390, height: 844 },
  "mobile paysage": { width: 844, height: 390 },
  "mobile étroit": { width: 320, height: 568 },
};

/** Étiquette complète et forme courte attendues de chaque examen de la démonstration. */
const LABELS: Record<string, [string, string]> = {
  "Partiel Cryptographie": ["Partiel", "Part."],
  "QCM Bases de données": ["QCM", "QCM"],
  "Réseaux avancés": ["TP noté", "Noté"],
  "Soutenance projet sécurité": ["Soutenance", "Sout."],
  RATTRAPAGES: ["Rattrapage", "Ratt."],
  "Soutenance de stage": ["Soutenance", "Sout."],
  "QCM Forensique": ["QCM", "QCM"],
  "Revue d'architecture": ["TD noté", "Noté"],
  "Quiz OWASP": ["Quiz", "Quiz"],
};

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ExamCard {
  name: string;
  title: string;
  inner: Box;
  /** Boîtes des lignes du titre (texte seul) */
  titleLines: Box[];
  border: { style: string; width: string; color: string; background: string };
  badge: (Box & { text: string; clipped: boolean; color: string; background: string }) | null;
}

/** Cartes d'examen visibles (contour tireté), leur titre et leur étiquette, mesurés. */
function readExams(page: Page): Promise<ExamCard[]> {
  return page.locator("main li > button.border-dashed").evaluateAll((buttons) =>
    buttons
      .filter((b) => !b.closest("[aria-hidden='true'], [inert]"))
      .map((button) => {
        const style = (el: typeof button) => button.ownerDocument.defaultView!.getComputedStyle(el);
        const box = (el: typeof button): Box => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        };
        const r = button.getBoundingClientRect();
        const spans = [...button.querySelectorAll("span")].filter(
          (s) => style(s).visibility !== "hidden",
        );
        const title = spans.find(
          (s) => s.matches(".font-bold") && /\b(line-clamp-[12]|truncate)\b/.test(s.className),
        )!;
        const badge = spans.find((s) => s.matches(".bg-examen")) ?? null;
        const card = style(button);
        // Dans une carte empilée, le titre suit l'étiquette en tête: on mesure son texte seul.
        const text = title.lastElementChild ?? title;
        return {
          name: button.getAttribute("aria-label")!,
          title: title.lastChild!.textContent!,
          inner: {
            left: r.left + button.clientLeft,
            right: r.left + button.clientLeft + button.clientWidth,
            top: r.top + button.clientTop,
            bottom: r.top + button.clientTop + button.clientHeight,
          },
          // Lignes visibles seulement: celles qu'un titre limité à une ou deux lignes masque
          // passent sous sa boîte.
          titleLines: [...text.getClientRects()]
            .filter((line) => (line.top + line.bottom) / 2 < title.getBoundingClientRect().bottom)
            .map((line) => ({
              left: line.left,
              right: line.right,
              top: line.top,
              bottom: line.bottom,
            })),
          border: {
            style: card.borderTopStyle,
            width: card.borderTopWidth,
            color: card.borderTopColor,
            background: card.backgroundColor,
          },
          badge: badge && {
            ...box(badge),
            text: badge.textContent!,
            clipped:
              badge.scrollWidth > badge.clientWidth + 0.5 ||
              badge.scrollHeight > badge.clientHeight + 0.5,
            color: style(badge).color,
            background: style(badge).backgroundColor,
          },
        };
      }),
  );
}

const inside = (line: Box, box: Box) =>
  line.left >= box.left - 0.5 &&
  line.right <= box.right + 0.5 &&
  line.top >= box.top - 0.5 &&
  line.bottom <= box.bottom + 0.5;

// La boîte d'une ligne de texte (zone de contenu de la police, 16 px pour 12 px) déborde
// de son interligne (14.4 px) de 0.8 px de chaque côté: 2 px de marge en hauteur.
const overlaps = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

/** Contraste WCAG de deux couleurs rgb() opaques. */
function contrast(a: string, b: string): number {
  const luminance = (color: string) => {
    const [r, g, bl] = color
      .match(/\d+(\.\d+)?/g)!
      .slice(0, 3)
      .map(Number);
    const channel = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(bl!);
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const ELLIPSIS = String.fromCharCode(0x2026);

/** Étiquettes attendues d'un titre affiché, peut-être tronqué. */
function labelsOf(title: string): [string, string] {
  const start = title.endsWith(ELLIPSIS) ? title.slice(0, -1) : title;
  return Object.entries(LABELS).find(([full]) => full.startsWith(start))?.[1] ?? ["?", "?"];
}

for (const [format, viewport] of Object.entries(formats)) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`examens, ${format}, thème ${scheme === "light" ? "clair" : "sombre"}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "formats fixés par le test");
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      });

      for (const view of ["day", "week"] as const) {
        for (const now of ["2026-12-10T08:00:00+01:00", "2026-12-17T08:00:00+01:00"]) {
          test(`vue ${view === "day" ? "jour" : "semaine"} du ${now.slice(8, 10)}: étiquette entière, jamais sur le titre, contour bien visible`, async ({
            page,
          }) => {
            await page.clock.setFixedTime(new Date(now));
            await page.addInitScript(
              ([key, value]) => localStorage.setItem(key, value),
              [VIEW_KEY, view],
            );
            await unlock(page);
            await expect(passwordField(page)).toHaveCount(0);
            await expect(
              page.getByRole("main").getByRole("listitem").getByRole("button").first(),
            ).toBeVisible();
            await settled(page);
            const fond = await page
              .locator("html")
              .evaluate((root) =>
                root.ownerDocument
                  .defaultView!.getComputedStyle(root)
                  .getPropertyValue("--color-fond"),
              );

            const exams = await readExams(page);
            expect(exams.length).toBeGreaterThan(0);
            for (const card of exams) {
              const [label, short] = labelsOf(card.title);
              // Contour tireté rouge de 2 px, à 3:1 au moins contre la carte et le fond.
              expect(card.border, card.name).toMatchObject({
                style: "dashed",
                width: "2px",
                color: RED[scheme],
              });
              expect(
                contrast(card.border.color, card.border.background),
                card.name,
              ).toBeGreaterThanOrEqual(3);
              expect(contrast(card.border.color, hexToRgb(fond)), card.name).toBeGreaterThanOrEqual(
                3,
              );
              // Le nom accessible dit toujours l'étiquette complète.
              expect(card.name).toContain(`, ${label}, `);
              const { badge } = card;
              // Toute carte assez grande pour une ligne de plus porte son étiquette.
              const height = card.inner.bottom - card.inner.top;
              const width = card.inner.right - card.inner.left;
              if (height >= 60 && width >= 60) expect(badge, card.name).not.toBeNull();
              if (!badge) continue;
              // Entière, lisible, dans la carte, sans toucher au titre.
              expect([label, short], card.name).toContain(badge.text);
              expect(badge.clipped, `${card.name}: étiquette rognée`).toBe(false);
              expect(inside(badge, card.inner), `${card.name}: étiquette hors de la carte`).toBe(
                true,
              );
              expect(
                card.titleLines.some((line) => overlaps(badge, line)),
                `${card.name}: étiquette sur le titre`,
              ).toBe(false);
              expect(badge.background).toBe(RED[scheme]);
              expect(contrast(badge.color, badge.background)).toBeGreaterThanOrEqual(4.5);
            }

            // Marques des cas particuliers (distanciel, cours commun): entières dans leur
            // carte, sans toucher au texte.
            const markers = await page.locator("main li > button").evaluateAll((buttons) =>
              buttons
                .filter((b) => !b.closest("[aria-hidden='true'], [inert]"))
                .flatMap((button) => {
                  const r = button.getBoundingClientRect();
                  const inner = {
                    left: r.left + button.clientLeft,
                    right: r.left + button.clientLeft + button.clientWidth,
                    top: r.top + button.clientTop,
                    bottom: r.top + button.clientTop + button.clientHeight,
                  };
                  const texts = [...button.querySelectorAll("span")]
                    .filter((s) => s.children.length === 0 && s.textContent!.trim() !== "")
                    .filter(
                      (s) =>
                        button.ownerDocument.defaultView!.getComputedStyle(s).visibility !==
                        "hidden",
                    )
                    // Lignes visibles seulement: un titre limité masque les suivantes.
                    .flatMap((s) => {
                      const clamp = s.closest(".line-clamp-1, .line-clamp-2");
                      const bottom = clamp ? clamp.getBoundingClientRect().bottom : Infinity;
                      return [...s.getClientRects()].filter(
                        (line) => (line.top + line.bottom) / 2 < bottom,
                      );
                    });
                  return [...button.querySelectorAll("svg:not([data-dino] svg)")].map((svg) => {
                    const m = svg.getBoundingClientRect();
                    return {
                      name: button.getAttribute("aria-label")!,
                      box: { left: m.left, right: m.right, top: m.top, bottom: m.bottom },
                      inner,
                      texts: texts.map((t) => ({
                        left: t.left,
                        right: t.right,
                        top: t.top,
                        bottom: t.bottom,
                      })),
                    };
                  });
                }),
            );
            for (const marker of markers) {
              // Icône dans une ligne qui dépasse de la carte (salle masquée): rejetée hors d'elle.
              if (marker.box.left >= marker.inner.right) continue;
              expect(inside(marker.box, marker.inner), `${marker.name}: marque`).toBe(true);
              expect(
                marker.texts.some((t) => overlaps(marker.box, t)),
                `${marker.name}: marque sur le texte`,
              ).toBe(false);
            }
            if (viewport.width === 1440 && now.startsWith("2026-12-17")) {
              // Cours commun et distanciel marqués sur les cartes assez grandes.
              const names = markers.map((m) => m.name);
              expect(names.some((n) => n.endsWith("cours commun avec Dev"))).toBe(true);
              expect(names.some((n) => n.startsWith("Cyber, TD noté, Revue"))).toBe(true);
            }

            const overflow = await page
              .locator("html")
              .evaluate((root) => root.scrollWidth - root.clientWidth);
            expect(overflow).toBe(0);
          });
        }
      }
    });
  }
}

/** "#fff6e5" en "rgb(255, 246, 229)". */
function hexToRgb(hex: string): string {
  const value = hex.trim().replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
