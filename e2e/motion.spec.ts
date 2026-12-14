import { expect, test, type Page } from "@playwright/test";
import { dayView, settled, unlock, weekViewOnly } from "./unlock.ts";

// Mouvement de docs/DESIGN.md: 120 à 200 ms ease-out pour le changement de jour
// (glissement de 16 px et fondu), l'ouverture du panneau et le passage des sélecteurs;
// transform et opacity seuls (D040).
const EASE_OUT = "cubic-bezier(0, 0, 0.2, 1)";

/** Propriétés qu'une animation peut faire bouger sans mise en page ni repeinture (D040). */
const COMPOSITED = ["opacity", "transform", "translate"];

/** Animation vue pendant une action: cible, durée, courbe, propriétés et images clés. */
interface Seen {
  target: string;
  duration: number;
  easing: string;
  properties: string[];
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
            : "script";
        // La courbe d'une @keyframes est portée par ses images clés, celle d'une transition par l'effet.
        const keyframes: ({ easing: string; opacity?: string; translate?: string } & Record<
          string,
          unknown
        >)[] = effect.getKeyframes();
        const properties = new Set(
          keyframes.flatMap((frame) =>
            Object.keys(frame).filter(
              (key) => !["offset", "computedOffset", "easing", "composite"].includes(key),
            ),
          ),
        );
        seen.set(animation, {
          target: `${effect.target?.tagName ?? ""}${effect.pseudoElement ?? ""} ${name}`,
          duration: Number(timing.duration),
          easing: css ? keyframes[0]!.easing : timing.easing,
          properties: [...properties],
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

/** Toutes les animations vues: transform et opacity seuls, dans la plage de durées. */
function expectComposited(seen: Seen[]) {
  for (const animation of seen) {
    for (const property of animation.properties) {
      expect(COMPOSITED, `${animation.target}: ${property}`).toContain(property);
    }
    expectMotion(animation);
  }
}

const find = (seen: Seen[], target: string) => seen.find((s) => s.target.includes(target));

async function openAt(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00+01:00"));
  await unlock(page);
  await expect(
    page.getByRole("main").getByRole("listitem").getByRole("button").first(),
  ).toBeVisible();
}

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const card = (page: Page) =>
  page.getByRole("main").getByRole("listitem").getByRole("button").first();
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
    expectComposited(seen);
  });

  test("deux jours rapprochés: le second repart de l'opacité du premier, sans scintiller", async ({
    page,
  }) => {
    await dayView(page);
    await openAt(page);
    // Deux pas dans la page même, à 60 ms d'écart: le second arrive en pleine arrivée du
    // premier, quelle que soit la latence du protocole. Opacité relevée à chaque image après
    // la première, qui part de 0 comme tout pas.
    const samples = await page.getByRole("button", { name: "Jour suivant" }).evaluate(
      (button) =>
        new Promise<number[]>((resolve) => {
          const win = button.ownerDocument.defaultView!;
          const samples: number[] = [];
          const started = win.performance.now();
          (button as unknown as { click(): void }).click();
          win.setTimeout(() => (button as unknown as { click(): void }).click(), 60);
          // Au moins 450 ms, puis jusqu'à la fin des animations: sous charge le second pas peut
          // partir tard, et lire l'opacité avant la fin du fondu donnerait moins de 1. Le plafond
          // de 5 s ne sert qu'à ne pas boucler si une animation ne finissait jamais.
          const tick = () => {
            const view = win.document.querySelector("main > div");
            if (view) samples.push(Number(win.getComputedStyle(view).opacity));
            const elapsed = win.performance.now() - started;
            if (elapsed < 450 || (win.document.getAnimations().length > 0 && elapsed < 5000))
              win.requestAnimationFrame(tick);
            else resolve(samples);
          };
          win.requestAnimationFrame(() => win.requestAnimationFrame(tick));
        }),
    );
    await expect(title(page)).toHaveText("vendredi 11 décembre");
    expect(samples.length).toBeGreaterThan(5);
    // Jamais de retour vers 0: l'opacité ne fait que monter jusqu'à 1.
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!, `image ${i}: ${samples.join(", ")}`).toBeGreaterThanOrEqual(
        samples[i - 1]! - 0.02,
      );
    }
    // L'arrivée est finie: la vue est exactement opaque.
    await settled(page);
    await expect(page.locator("main > div").first()).toHaveCSS("opacity", "1");
    expect(samples.at(-1)).toBe(1);
  });

  test("un changement de vue fait apparaître la vue en fondu, sans glissement", async ({
    page,
  }) => {
    await dayView(page);
    await openAt(page);
    await page.getByRole("button", { name: "Jour suivant" }).click();
    // L'arrivée du jour suivant est terminée avant de changer de vue.
    await settled(page);
    for (const view of [1, 0]) {
      const seen = await record(page, () => views(page).nth(view).click());
      await expect(views(page).nth(view)).toHaveAttribute("aria-pressed", "true");
      expect(find(seen, "DIV entree-")).toBeUndefined();
      expectMotion(find(seen, "DIV fondu"));
      expectComposited(seen);
    }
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
    expectComposited(seen);
  });

  test("le panneau de détail sort en glissant, la feuille descend sous un voile qui s'efface", async ({
    page,
  }) => {
    await openAt(page);
    const wide = page.viewportSize()!.width >= 1024;
    for (const close of [
      () => page.getByRole("button", { name: "Fermer" }).first().click(),
      () => page.keyboard.press("Escape"),
    ]) {
      await card(page).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await settled(page);
      const seen = await record(page, close);
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(card(page)).toBeFocused();
      expectComposited(seen);
      if (wide) {
        // Panneau latéral: l'entrée à l'envers, 16 px vers la droite en s'effaçant.
        const exit = find(seen, "DIV script")!;
        expect(exit.keyframes.at(-1)).toEqual({ opacity: "0", translate: "16px" });
      } else {
        // Feuille: descente par transform, voile effacé avant la fin.
        expect(find(seen, "DIV transform")!.duration).toBe(200);
        expect(find(seen, "::backdrop script")!.keyframes.at(-1)!.opacity).toBe("0");
      }
    }
  });

  test("vue jour: la colonne s'écarte du panneau en glissant, le cours suivant arrive en fondu", async ({
    page,
  }) => {
    weekViewOnly(page);
    await dayView(page);
    await openAt(page);
    let seen = await record(page, () => card(page).click());
    await expect(page.getByRole("dialog")).toBeVisible();
    // La bande de la colonne glisse par translate, sans mise en page.
    expectMotion(find(seen, "MAIN translate"));
    expectComposited(seen);
    // Panneau ouvert, une autre carte: seul le contenu change, sans glissement du panneau.
    seen = await record(page, () =>
      page.getByRole("main").getByRole("listitem").getByRole("button").nth(1).click(),
    );
    expectMotion(find(seen, "DIV fondu"));
    expect(find(seen, "DIV fondu")!.keyframes[0]).toEqual({ opacity: "0", translate: undefined });
    expect(find(seen, "DIV entree-")).toBeUndefined();
    // Fermé, la colonne reprend sa place en même temps que le panneau sort.
    seen = await record(page, () => page.keyboard.press("Escape"));
    expectMotion(find(seen, "MAIN translate"));
    expectComposited(seen);
  });

  test("les sélecteurs passent d'un segment à l'autre en fondu", async ({ page }) => {
    await dayView(page);
    await openAt(page);
    for (const button of [weeks(page).nth(2), views(page).nth(1)]) {
      const seen = await record(page, () => button.click());
      await expect(button).toHaveAttribute("aria-pressed", "true");
      // Segment plein encre posé par-dessus, qui apparaît pendant que l'ancien s'efface.
      const fills = seen.filter((s) => s.target === "BUTTON::after opacity");
      expect(fills).toHaveLength(2);
      for (const fill of fills) expectMotion(fill);
      expectComposited(seen);
    }
  });

  test("glissement au doigt: le jour suit le doigt, puis revient en place s'il n'a pas assez glissé", async ({
    page,
  }) => {
    test.skip(!page.viewportSize() || page.viewportSize()!.width >= 1024, "vue jour tactile");
    await openAt(page);
    await settled(page);
    const view = page.locator("main > div");
    const box = (await view.boundingBox())!;
    const y = box.y + 200;
    const x = box.x + box.width / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove", dx: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x: x + dx, y }] });
    const offset = () =>
      view.evaluate((el) => {
        const win = el.ownerDocument.defaultView!;
        const style = win.getComputedStyle(el);
        return {
          x: new win.DOMMatrixReadOnly(style.transform).m41,
          opacity: Number(style.opacity),
        };
      });
    await touch("touchStart", 0);
    for (const dx of [-10, -20, -30, -40]) await touch("touchMove", dx);
    // Il suit le doigt (40 px, moins les 8 px qui ont choisi l'axe) et s'estompe un peu.
    await expect.poll(async () => (await offset()).x).toBeLessThan(-25);
    expect((await offset()).opacity).toBeLessThan(1);
    // 40 px: pas assez pour changer de jour, il revient en place en douceur.
    const seen = await record(page, () =>
      cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }).then(() => {}),
    );
    await cdp.detach();
    await expect(title(page)).toHaveText("mercredi 9 décembre");
    expectMotion(find(seen, "DIV transform"));
    expectComposited(seen);
    expect(await offset()).toEqual({ x: 0, opacity: 1 });
  });

  test("glissement au doigt assez long: le jour voisin arrive depuis l'opacité atteinte", async ({
    page,
  }) => {
    test.skip(!page.viewportSize() || page.viewportSize()!.width >= 1024, "vue jour tactile");
    await openAt(page);
    await settled(page);
    const box = (await page.locator("main > div").boundingBox())!;
    const y = box.y + 200;
    const x = box.x + box.width / 2 + 60;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let dx = 10; dx <= 120; dx += 10) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - dx, y }],
      });
    }
    // 120 px sous le doigt: estompé à 52 % (dragPose), une fois le dernier mouvement posé.
    const opacity = () =>
      page
        .locator("main > div")
        .evaluate((el) => Number(el.ownerDocument.defaultView!.getComputedStyle(el).opacity));
    await expect.poll(opacity).toBeCloseTo(0.52, 2);
    // Opacité du jour sous le doigt, puis de chaque image jusqu'à l'arrivée du jour suivant.
    const sampler = await page.locator("html").evaluateHandle((root) => {
      const win = root.ownerDocument.defaultView!;
      const samples: number[] = [];
      let running = true;
      const tick = () => {
        const view = win.document.querySelector("main > div");
        if (view) samples.push(Number(win.getComputedStyle(view).opacity));
        if (running) win.requestAnimationFrame(tick);
      };
      tick();
      return {
        stop: () => {
          running = false;
          return samples;
        },
      };
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await expect(title(page)).toHaveText("jeudi 10 décembre");
    // Fin de l'arrivée, puis deux images pour que l'échantillonneur relève l'état final.
    await settled(page);
    await page.locator("html").evaluate(
      (root) =>
        new Promise((done) => {
          const win = root.ownerDocument.defaultView!;
          win.requestAnimationFrame(() => win.requestAnimationFrame(done));
        }),
    );
    const samples = await sampler.evaluate((s) => s.stop());
    // Estompé sous le doigt (pas à 0), puis jamais de retour vers 0 jusqu'à 1.
    expect(samples[0]!).toBeGreaterThan(0.3);
    expect(samples[0]!).toBeLessThan(1);
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!, `image ${i}: ${samples.join(", ")}`).toBeGreaterThanOrEqual(
        samples[i - 1]! - 0.02,
      );
    }
    expect(samples.at(-1)).toBe(1);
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
      ["vue jour", () => views(page).nth(0).click()],
      ["panneau", () => card(page).click()],
    ];
    for (const [name, action] of actions) {
      expect(await record(page, action), name).toEqual([]);
    }
    await expect(page.getByRole("dialog")).toBeVisible();
    if (page.viewportSize()!.width >= 1024) {
      // Panneau latéral: une autre carte change le cours sans fondu.
      const other = page.getByRole("main").getByRole("listitem").getByRole("button").nth(1);
      expect(await record(page, () => other.click()), "autre carte").toEqual([]);
    }
    const close = () => page.getByRole("button", { name: "Fermer" }).first().click();
    expect(await record(page, close), "fermeture").toEqual([]);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
