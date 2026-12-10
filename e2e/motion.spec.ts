import { expect, test, type Page } from "@playwright/test";
import { dayView, settled, unlock, weekViewOnly } from "./unlock.ts";

// Mouvement de docs/DESIGN.md: 120 à 200 ms ease-out pour le changement de jour
// (glissement de 16 px et fondu), l'ouverture du panneau et le passage des sélecteurs.
const EASE_OUT = "cubic-bezier(0, 0, 0.2, 1)";

/** Animation vue pendant une action: cible, durée, courbe et images clés. */
interface Seen {
  target: string;
  duration: number;
  easing: string;
  keyframes: { opacity?: string; translate?: string }[];
}

/**
 * Relève à chaque image toutes les animations de la page (transitions et animations CSS)
 * pendant `action` et les 400 ms qui suivent.
 */
async function record(page: Page, action: () => Promise<void>): Promise<Seen[]> {
  // Sans types DOM côté e2e, comme ailleurs: tout passe par la fenêtre de l'élément.
  const handle = await page.locator("html").evaluateHandle((root) => {
    const win = root.ownerDocument.defaultView!;
    const seen = new Map<unknown, Seen>();
    let running = true;
    const tick = () => {
      for (const animation of win.document.getAnimations()) {
        const effect = animation.effect;
        const timing = effect.getTiming();
        const css = animation instanceof win.CSSAnimation;
        const name = css
          ? animation.animationName
          : animation instanceof win.CSSTransition
            ? animation.transitionProperty
            : "";
        // La courbe d'une @keyframes est portée par ses images clés, celle d'une transition par l'effet.
        const keyframes: { easing: string; opacity?: string; translate?: string }[] =
          effect.getKeyframes();
        seen.set(animation, {
          target: `${effect.target?.tagName ?? ""}${effect.pseudoElement ?? ""} ${name}`,
          duration: Number(timing.duration),
          easing: css ? keyframes[0]!.easing : timing.easing,
          keyframes: keyframes.map(({ opacity, translate }) => ({ opacity, translate })),
        });
      }
      if (running) win.requestAnimationFrame(tick);
    };
    tick();
    return {
      stop: () => {
        running = false;
        return [...seen.values()];
      },
    };
  });
  await action();
  await page.waitForTimeout(400);
  return handle.evaluate((recorder) => recorder.stop());
}

function expectMotion(animation: Seen | undefined) {
  expect(animation).toBeDefined();
  expect(animation!.duration).toBeGreaterThanOrEqual(120);
  expect(animation!.duration).toBeLessThanOrEqual(200);
  expect(animation!.easing).toBe(EASE_OUT);
}

const find = (seen: Seen[], target: string) => seen.find((s) => s.target.includes(target));

async function openAt(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00+01:00"));
  await unlock(page);
  await expect(page.getByRole("main").getByRole("button").first()).toBeVisible();
}

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const card = (page: Page) => page.getByRole("main").getByRole("button").first();
const weeks = (page: Page) => page.getByRole("group", { name: "Semaine" }).getByRole("button");
const views = (page: Page) => page.getByRole("group", { name: "Vue" }).getByRole("button");

test.describe("avec le mouvement", () => {
  test("changement de jour: la vue glisse de 16 px avec un fondu dans le sens du pas", async ({
    page,
  }) => {
    await dayView(page);
    await openAt(page);

    // Le jour suivant arrive de la droite en apparaissant, le précédent de la gauche.
    let seen = await record(page, () => page.getByRole("button", { name: "Jour suivant" }).click());
    await expect(title(page)).toHaveText("jeudi 10 décembre");
    expectMotion(find(seen, "DIV entree-droite"));
    expect(find(seen, "DIV entree-droite")!.keyframes[0]).toEqual({
      opacity: "0",
      translate: "16px",
    });

    seen = await record(page, () => page.keyboard.press("ArrowLeft"));
    await expect(title(page)).toHaveText("mercredi 9 décembre");
    expectMotion(find(seen, "DIV entree-gauche"));
    expect(find(seen, "DIV entree-gauche")!.keyframes[0]).toEqual({
      opacity: "0",
      translate: "-16px",
    });

    // Le sélecteur de semaine change aussi de jour: la vue glisse vers la semaine choisie.
    seen = await record(page, () => weeks(page).nth(0).click());
    await expect(title(page)).toHaveText("mercredi 2 décembre");
    expectMotion(find(seen, "DIV entree-gauche"));
  });

  test("un changement de vue ne fait pas glisser la vue", async ({ page }) => {
    await dayView(page);
    await openAt(page);
    await page.getByRole("button", { name: "Jour suivant" }).click();
    // L'arrivée du jour suivant est terminée avant de changer de vue.
    await settled(page);
    const seen = await record(page, () => views(page).nth(1).click());
    await expect(views(page).nth(1)).toHaveAttribute("aria-pressed", "true");
    expect(find(seen, "DIV entree-")).toBeUndefined();
  });

  test("vue semaine: la grille glisse aussi d'une semaine à l'autre", async ({ page }) => {
    weekViewOnly(page);
    await openAt(page);
    const seen = await record(page, () =>
      page.getByRole("button", { name: "Semaine suivante" }).click(),
    );
    await expect(title(page)).toHaveText("Semaine du 14 au 18 décembre");
    expectMotion(find(seen, "DIV entree-droite"));
  });

  test("le panneau de détail monte ou glisse de 16 px avec un fondu", async ({ page }) => {
    await openAt(page);
    const seen = await record(page, () => card(page).click());
    await expect(page.getByRole("dialog")).toBeVisible();
    const panel = find(seen, "DIV entree-");
    expectMotion(panel);
    const wide = page.viewportSize()!.width >= 1024;
    // Feuille du bas sous 64rem, panneau latéral au-delà.
    expect(panel!.keyframes[0]).toEqual({
      opacity: "0",
      translate: wide ? "16px" : "0px 16px",
    });
    // Voile de la feuille seulement: le panneau latéral n'en a pas (D026).
    if (wide) expect(find(seen, "::backdrop")).toBeUndefined();
    else expectMotion(find(seen, "::backdrop"));
  });

  test("vue jour: la colonne s'écarte du panneau en glissant, le cours suivant arrive en fondu", async ({
    page,
  }) => {
    weekViewOnly(page);
    await dayView(page);
    await openAt(page);
    let seen = await record(page, () => card(page).click());
    await expect(page.getByRole("dialog")).toBeVisible();
    expectMotion(find(seen, "MAIN margin-left"));
    // Panneau ouvert, une autre carte: seul le contenu change, sans glissement du panneau.
    seen = await record(page, () => page.getByRole("main").getByRole("button").nth(1).click());
    expectMotion(find(seen, "DIV fondu"));
    expect(find(seen, "DIV fondu")!.keyframes[0]).toEqual({ opacity: "0", translate: undefined });
    expect(find(seen, "DIV entree-")).toBeUndefined();
  });

  test("les sélecteurs passent d'un segment à l'autre en fondu", async ({ page }) => {
    await dayView(page);
    await openAt(page);
    for (const button of [weeks(page).nth(2), views(page).nth(1)]) {
      const seen = await record(page, () => button.click());
      await expect(button).toHaveAttribute("aria-pressed", "true");
      expectMotion(find(seen, "BUTTON background-color"));
      expectMotion(find(seen, "BUTTON color"));
    }
  });
});

test.describe("avec prefers-reduced-motion", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

  test("ni le jour, ni les sélecteurs, ni le panneau ne sont animés", async ({ page }) => {
    await dayView(page);
    await openAt(page);
    const actions: [string, () => Promise<void>][] = [
      ["jour suivant", () => page.getByRole("button", { name: "Jour suivant" }).click()],
      ["flèche du clavier", () => page.keyboard.press("ArrowLeft")],
      ["semaine", () => weeks(page).nth(2).click()],
      ["vue", () => views(page).nth(1).click()],
      [
        "semaine précédente",
        () => page.getByRole("button", { name: "Semaine précédente" }).click(),
      ],
      ["panneau", () => card(page).click()],
    ];
    for (const [name, action] of actions) {
      expect(await record(page, action), name).toEqual([]);
    }
    await expect(page.getByRole("dialog")).toBeVisible();
    if (page.viewportSize()!.width >= 1024) {
      // Panneau latéral: une autre carte change le cours sans fondu.
      const other = page.getByRole("main").getByRole("button").nth(1);
      expect(await record(page, () => other.click()), "autre carte").toEqual([]);
    }
  });
});
