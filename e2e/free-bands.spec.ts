import { expect, test, type Page } from "@playwright/test";
import { dayView, expectDecrypted, isWide, settled, unlock, weekViewOnly } from "./unlock.ts";

// Bandes des créneaux libres refaites et masquables depuis le menu Réglages (#70, D045, #126).
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
});

const settingsButton = (page: Page) => page.getByRole("button", { name: "Réglages" });
const toggle = (page: Page) => page.getByRole("switch", { name: "Créneaux libres" });
const bandLists = (page: Page) => page.getByRole("list", { name: "Créneaux libres communs" });
const views = (page: Page) => page.getByRole("group", { name: "Vue" });

test("la bascule masque les bandes en vue jour et semaine, et le choix est restauré à l'ouverture", async ({
  page,
}) => {
  await dayView(page);
  await unlock(page);
  await expectDecrypted(page);
  await expect(bandLists(page)).toHaveCount(1);

  await settingsButton(page).click();
  await expect(toggle(page)).toBeChecked();
  // Toute la ligne du libellé est la cible: 44 px de haut.
  const row = page.locator("label").filter({ has: toggle(page) });
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await row.click();
  await expect(toggle(page)).not.toBeChecked();
  await page.keyboard.press("Escape");
  // Masquées, les bandes s'effacent et sortent de l'arbre d'accessibilité.
  await expect(bandLists(page)).toHaveCount(0);
  await expect(page.getByText("12:15 - 13:30", { exact: true })).toBeHidden();

  await views(page).getByRole("button", { name: "Semaine" }).click();
  await settled(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Semaine du 7 au 11 décembre");
  await expect(bandLists(page)).toHaveCount(0);

  // Rouverte, la page garde le choix, en vue semaine comme en vue jour.
  await unlock(page);
  await expectDecrypted(page);
  await expect(bandLists(page)).toHaveCount(0);
  await views(page).getByRole("button", { name: "Jour" }).click();
  await settled(page);
  await expect(bandLists(page)).toHaveCount(0);

  // Au clavier: Tab passe des thèmes à la bascule, Espace la rallume.
  await settingsButton(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Système" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(toggle(page)).toBeFocused();
  await expect(toggle(page)).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Space");
  await expect(toggle(page)).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(bandLists(page)).toHaveCount(1);
  await expect(bandLists(page).getByText("12:15 - 13:30", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("creneausaure.libres"))).toBe("on");
});

test("aux quatre formats, en clair et en sombre, les bandes restent sobres et leurs pastilles lisibles et entières", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 390, height: 844 },
    { width: 390, height: 700 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const view of ["Jour", "Semaine"]) {
        await views(page).getByRole("button", { name: view }).click();
        await settled(page);
        const where = `${viewport.width}x${viewport.height} ${scheme} ${view}`;
        await expect(bandLists(page).first(), where).toBeVisible();
        const measured = await bandLists(page)
          .locator("li")
          .evaluateAll((bands) => {
            const doc = bands[0]!.ownerDocument;
            const style = (element: (typeof bands)[number]) =>
              doc.defaultView!.getComputedStyle(element);
            const context = doc.createElement("canvas").getContext("2d")!;
            const rgb = (color: string) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return [...context.getImageData(0, 0, 1, 1).data];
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
            const encre = style(doc.body).color;
            return bands.map((band) => {
              const decor = band.firstElementChild!;
              const pill = band.querySelector(
                "span[aria-hidden='true'].rounded-full:not([data-measure] *)",
              );
              const box = band.getBoundingClientRect();
              const pillBox = pill?.getBoundingClientRect();
              return {
                inkBorder: style(decor).borderTopColor === encre,
                contrast: pill
                  ? ratio(rgb(style(pill).color), rgb(style(pill).backgroundColor))
                  : 5,
                pillOpaque: pill ? rgb(style(pill).backgroundColor)[3] === 255 : true,
                clipped: pill ? pill.scrollWidth > pill.clientWidth : false,
                inside: pillBox
                  ? pillBox.left >= box.left &&
                    pillBox.right <= box.right &&
                    pillBox.top >= box.top - 0.5 &&
                    pillBox.bottom <= box.bottom + 0.5
                  : true,
                pillHeight: pillBox?.height ?? 0,
              };
            });
          });
        expect(measured.length, where).toBeGreaterThan(0);
        for (const band of measured) {
          expect(band.inkBorder, where).toBe(false);
          expect(band.contrast, where).toBeGreaterThanOrEqual(4.5);
          expect(band.pillOpaque, where).toBe(true);
          expect(band.clipped, where).toBe(false);
          expect(band.inside, where).toBe(true);
        }
        // Trois hauteurs de pastille au plus, avec dino, sans dino et compacte (#169): aucune n'est écrasée.
        const heights = new Set(measured.filter((b) => b.pillHeight > 0).map((b) => b.pillHeight));
        expect(heights.size, where).toBeLessThanOrEqual(3);
      }
    }
  }
});

test("la pastille d'un créneau d'ouverture ou de fermeture se dégrade avec la largeur, sans être tranchée", async ({
  page,
}) => {
  weekViewOnly(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  await settled(page);
  type Sample = {
    label: string;
    text: string | null;
    hasDino: boolean;
    inside: boolean;
    opens: boolean;
    closes: boolean;
    sr: string;
  };
  const read = (): Promise<Sample[]> =>
    bandLists(page)
      .locator("li")
      .evaluateAll((bands) =>
        bands.map((band) => {
          const list = band.parentElement!.getBoundingClientRect();
          const box = band.getBoundingClientRect();
          const pill = band.querySelector(
            "span[aria-hidden='true'].rounded-full:not([data-measure] *)",
          );
          const pillBox = pill?.getBoundingClientRect();
          return {
            label: band.querySelector(".sr-only")!.textContent!,
            text: pill ? pill.textContent : null,
            hasDino: !!pill?.querySelector("svg"),
            inside: pillBox
              ? pillBox.left >= box.left - 0.5 &&
                pillBox.right <= box.right + 0.5 &&
                pill!.scrollWidth <= pill!.clientWidth
              : true,
            opens: box.top - list.top < 1,
            closes: list.bottom - box.bottom < 9,
            sr: band.querySelector(".sr-only")!.textContent!,
          };
        }),
      );
  // La mesure suit le redimensionnement au tour suivant: attendre que la lecture se stabilise.
  const sample = async (width: number): Promise<Sample[]> => {
    await page.addStyleTag({
      content: `ul[aria-label="Créneaux libres communs"] { right: auto !important; width: ${width}px !important; }`,
    });
    let last = "";
    await expect
      .poll(async () => {
        const now = JSON.stringify(await read());
        const stable = now === last;
        last = now;
        return stable;
      })
      .toBe(true);
    return read();
  };
  const rank = (b: Sample) => (b.text === null ? 3 : b.hasDino ? 0 : b.text.includes("-") ? 1 : 2);
  let previous: Sample[] | null = null;
  const forms = new Set<number>();
  for (const width of [220, 120, 90, 60, 30]) {
    const bands = await sample(width);
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.some((b) => b.opens)).toBe(true);
    expect(bands.some((b) => b.closes)).toBe(true);
    bands.forEach((band, i) => {
      expect(band.inside, `${width} px: ${band.label}`).toBe(true);
      expect(band.sr).toMatch(/^Créneau libre commun, \d\d:\d\d - \d\d:\d\d$/);
      // Une pastille ne reprend jamais une forme plus complète quand la place diminue.
      if (previous) expect(rank(band)).toBeGreaterThanOrEqual(rank(previous[i]!));
      forms.add(rank(band));
    });
    previous = bands;
  }
  // Complète, sans dino, heure de début seule et absente se sont toutes présentées.
  expect([...forms].sort()).toEqual([0, 1, 2, 3]);
});

test("la pastille d'un créneau court d'ouverture ou de fermeture se dégrade avec la hauteur et la largeur de la bande, sans être tranchée (#156, #167)", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  test.setTimeout(240_000);
  // Mardi 8 décembre de la démonstration: 30 minutes libres en ouverture (8:00) et en fermeture (19:30).
  await page.clock.setFixedTime(new Date("2026-12-08T10:00:00+01:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  // Hauteurs de pastille à 10 px (`pillSizeForHeight`): compacte (sans contour), horaires seuls,
  // puis avec le petit dino.
  const HEIGHTS = {
    Jour: { compact: 10, plain: 15.6, dino: 17.6 },
    Semaine: { compact: 10, plain: 16, dino: 18 },
  };
  const seen = new Set<string>();
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 390, height: 820 },
    { width: 390, height: 808 },
    { width: 390, height: 780 },
    { width: 390, height: 740 },
    { width: 390, height: 700 },
    { width: 412, height: 915 },
    { width: 412, height: 780 },
    { width: 360, height: 780 },
    { width: 360, height: 640 },
    { width: 375, height: 667 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
    { width: 740, height: 360 },
    { width: 667, height: 375 },
    { width: 820, height: 1180 },
    { width: 1024, height: 768 },
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const view of ["Jour", "Semaine"] as const) {
        await views(page).getByRole("button", { name: view }).click();
        await settled(page);
        const where = `${viewport.width}x${viewport.height} ${scheme} ${view}`;
        await expect(bandLists(page).first(), where).toBeAttached();
        // La mesure suit le redimensionnement au tour suivant: attendre que la lecture se stabilise.
        let last = "";
        const read = () =>
          bandLists(page)
            .locator("li")
            .evaluateAll(
              (bands, designed) =>
                bands.map((band) => {
                  const box = band.getBoundingClientRect();
                  const pill = band.querySelector(
                    "span[aria-hidden='true'].rounded-full:not([data-measure] *)",
                  );
                  const pillBox = pill?.getBoundingClientRect();
                  // Largeur de l'heure de début seule à 10 px: celle de la pastille ordinaire,
                  // ou de la compacte (les deux dernières formes mesurées) dans une bande basse.
                  const ghosts = band.querySelectorAll("[data-measure]");
                  const start = ghosts[6]?.firstElementChild ?? ghosts[4]?.firstElementChild;
                  return {
                    label: band.querySelector(".sr-only")!.textContent!,
                    height: box.height,
                    // Place de la pastille: la bande moins le padding de 4 px de chaque côté.
                    startWidth: start ? (start.getBoundingClientRect().width * 10) / designed : 0,
                    room: box.width - 8,
                    shown: !!pill,
                    compact: ghosts.length > 5,
                    flat:
                      !!pill &&
                      band.ownerDocument.defaultView!.getComputedStyle(pill).borderTopWidth ===
                        "0px",
                    hasDino: !!pill?.querySelector("svg"),
                    size: pill
                      ? parseFloat(band.ownerDocument.defaultView!.getComputedStyle(pill).fontSize)
                      : 0,
                    inside: pillBox
                      ? pillBox.left >= box.left - 0.5 &&
                        pillBox.right <= box.right + 0.5 &&
                        pillBox.top >= box.top - 0.5 &&
                        pillBox.bottom <= box.bottom + 0.5 &&
                        pill!.scrollWidth <= pill!.clientWidth
                      : true,
                  };
                }),
              view === "Jour" ? 11 : 10,
            );
        await expect
          .poll(async () => {
            const now = JSON.stringify(await read());
            const stable = now === last;
            last = now;
            return stable;
          })
          .toBe(true);
        const bands = await read();
        const short = bands.filter((b) => /(08:00 - 08:30|19:30 - 20:00)$/.test(b.label));
        // En vue semaine, d'autres jours ont aussi un créneau court à l'ouverture ou à la fermeture.
        if (view === "Jour") expect(short.length, where).toBe(2);
        else expect(short.length, where).toBeGreaterThanOrEqual(2);
        for (const band of bands) {
          expect(band.inside, `${where}: ${band.label}`).toBe(true);
          if (band.shown) expect(band.size, `${where}: ${band.label}`).toBeGreaterThanOrEqual(10);
        }
        const { compact, plain, dino } = HEIGHTS[view];
        for (const band of short) {
          const at = `${where}: ${band.label} (${band.height} px, ${band.room} px de large)`;
          // La même règle pour l'ouverture et la fermeture: la pastille est omise seulement si
          // même l'heure de début à 10 px, compacte sous la hauteur des horaires seuls, ne tient
          // pas en hauteur ou en largeur.
          const fits =
            band.height >= (band.height < plain ? compact : plain) &&
            band.room >= band.startWidth - 0.5;
          expect(band.shown, at).toBe(fits);
          // La forme compacte (sans contour) n'apparaît que sous la hauteur des horaires seuls.
          if (band.shown) expect(band.flat, at).toBe(band.height < plain);
          if (band.height < dino) expect(band.hasDino, at).toBe(false);
          // Dans une bande large, le dino est là dès que la hauteur le permet.
          if (band.height >= dino && band.room >= 200) expect(band.hasDino, at).toBe(true);
          seen.add(
            `${view}:${!band.shown ? "none" : band.flat ? "compact" : band.hasDino ? "dino" : "plain"}`,
          );
        }
      }
    }
  }
  // En vue jour comme en vue semaine: avec dino, sans dino (horaires seuls réduits), compacte et omise.
  const forms = (view: string) =>
    [...seen]
      .filter((f) => f.startsWith(view))
      .map((f) => f.split(":")[1])
      .sort();
  expect(forms("Jour")).toEqual(["compact", "dino", "none", "plain"]);
  expect(forms("Semaine")).toContain("plain");
  expect(forms("Semaine")).toContain("compact");
  expect(forms("Semaine")).toContain("none");
});

// Formats d'ordinateur (barres d'onglets et des tâches comprises, zooms de 90 %, 110 % et 125 %
// d'un 1920x1080 ramenés en pixels CSS) et ceux de l'issue #188.
const FADE_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 700 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 780 },
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1745, height: 982 },
  { width: 1920, height: 950 },
  { width: 1920, height: 1080 },
  { width: 2133, height: 1200 },
  { width: 2560, height: 1440 },
];

test("la bande de fermeture, du créneau court au long, s'estompe jusqu'à la borne de l'axe et l'atteint (#188)", async ({
  page,
}) => {
  test.skip(!isWide(page), "formats parcourus une fois, depuis le projet desktop");
  test.setTimeout(300_000);
  // Mardi 8 décembre de la démonstration: 30 minutes libres en fermeture (19:30 - 20:00).
  await page.clock.setFixedTime(new Date("2026-12-08T10:00:00+01:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await unlock(page);
  await expectDecrypted(page);
  const closing = (view: string) =>
    bandLists(page)
      .locator("li")
      .filter({ hasText: view === "Jour" ? "19:30 - 20:00" : /- 20:00$/ });
  await page.addStyleTag({ content: "html.sans-hachures .hachures-libre { visibility: hidden; }" });
  // Rectangles des bandes de fermeture, et de leur pastille, dans la fenêtre.
  const rects = () =>
    page.locator("body").evaluate((body) =>
      [...body.ownerDocument.querySelectorAll('ul[aria-label="Créneaux libres communs"] li')]
        .filter((li) => /- 20:00$/.test(li.querySelector(".sr-only")!.textContent!))
        .map((li) => {
          const box = li.getBoundingClientRect();
          const pill = li.querySelector(
            "span[aria-hidden='true'].rounded-full:not([data-measure] *)",
          );
          const pillBox = pill?.getBoundingClientRect();
          const list = li.parentElement!.getBoundingClientRect();
          return {
            label: li.querySelector(".sr-only")!.textContent!,
            box: { x: box.x, y: box.y, width: box.width, height: box.height },
            list: { bottom: list.bottom },
            pill: pillBox ? { left: pillBox.left, right: pillBox.right } : null,
          };
        }),
    );
  type Rect = Awaited<ReturnType<typeof rects>>[number];
  // Écart moyen de couleur, par canal, entre la page avec et sans hachures sur la ligne `y` de la
  // bande, hors de sa pastille, qui est la même des deux côtés.
  const differences = (a: Buffer, b: Buffer, bands: Rect[]) =>
    page.locator("body").evaluate(
      async (body, [one, other, rows]) => {
        const doc = body.ownerDocument;
        const win = doc.defaultView!;
        // createImageBitmap plutôt qu'une image `data:`, que la politique de la page peut refuser.
        const read = async (base64: string) => {
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const image = await win.createImageBitmap(new Blob([bytes], { type: "image/png" }));
          const canvas = doc.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d")!;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height);
        };
        const [x, y] = [await read(one as string), await read(other as string)];
        const mean = (band: (typeof bands)[number], row: number) => {
          let sum = 0;
          let count = 0;
          for (
            let col = Math.ceil(band.box.x) + 10;
            col < band.box.x + band.box.width - 10;
            col++
          ) {
            if (band.pill && col >= band.pill.left - 1 && col <= band.pill.right + 1) continue;
            const at = (Math.round(row) * x.width + col) * 4;
            for (let c = 0; c < 3; c++) sum += Math.abs(x.data[at + c]! - y.data[at + c]!);
            count += 3;
          }
          return count ? sum / count : 0;
        };
        return (rows as typeof bands).map((band) => ({
          top: mean(band, band.box.y),
          bottom: mean(band, band.box.y + band.box.height - 1),
        }));
      },
      [a.toString("base64"), b.toString("base64"), bands] as const,
    );
  for (const viewport of FADE_VIEWPORTS) {
    await page.setViewportSize(viewport);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const view of ["Jour", "Semaine"] as const) {
        await views(page).getByRole("button", { name: view }).click();
        await settled(page);
        const where = `${viewport.width}x${viewport.height} ${scheme} ${view}`;
        const count = await closing(view).count();
        expect(count, where).toBeGreaterThan(0);
        await closing(view).filter({ hasText: "19:30 - 20:00" }).scrollIntoViewIfNeeded();
        // La mesure suit le redimensionnement au tour suivant: attendre que la lecture se stabilise.
        let last = "";
        await expect
          .poll(
            async () => {
              const now = JSON.stringify(await rects());
              const stable = now === last;
              last = now;
              return stable;
            },
            { message: where },
          )
          .toBe(true);
        // Celles que la fenêtre montre en entier: en vue semaine sur téléphone, la page défile de côté.
        const bands = (await rects()).filter(
          (b) =>
            /19:30 - 20:00$/.test(b.label) ||
            (b.box.x >= 0 &&
              b.box.x + b.box.width <= viewport.width &&
              b.box.y >= 0 &&
              b.box.y + b.box.height <= viewport.height),
        );
        expect(bands.length, where).toBeGreaterThan(0);
        const withDecor = await page.screenshot();
        await page.locator("html").evaluate((root) => root.classList.add("sans-hachures"));
        const without = await page.screenshot();
        await page.locator("html").evaluate((root) => root.classList.remove("sans-hachures"));
        const rows = await differences(withDecor, without, bands);
        bands.forEach((band, i) => {
          const label = `${where}: ${band.label}`;
          const { top, bottom } = rows[i]!;
          // La bande va jusqu'à la borne de l'axe: elle n'a aucune carte à distance à garder après elle.
          expect.soft(band.list.bottom - (band.box.y + band.box.height), label).toBeLessThan(1);
          // Hachures et contour s'estompent jusqu'à la dernière ligne de la bande.
          expect.soft(top, `${label}: le contour du haut se voit`).toBeGreaterThan(8);
          expect
            .soft(
              bottom,
              `${label}: écart ${bottom.toFixed(1)} sur la dernière ligne contre ${top.toFixed(1)} sur le contour du haut`,
            )
            .toBeLessThan(top * 0.2);
        });
      }
    }
  }
});
